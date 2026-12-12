import JSZip from 'jszip';
import { API_BASE_URL } from '../../../../../config';
import { registrationsApi } from '../../../../../services/admin/registrationsApi';
import { Submission } from '../../../../../types';
import { Program } from '../../../../../types/event';
import { formatToDDMMYYYY } from '../../../../../utils/dateFormat';
import { fetchImageBlobCorsSafe } from '../../../../../utils/canvasMediaDownload';
import { isMissingCouplePhoto, getBestContactPhone, getMissingPhotoWhatsAppUrl } from '../../../registrations/types';
import {
  resolvePhotoUrl as sharedResolvePhotoUrl,
  loadSafeCanvasImage,
  buildFramedPhotosZip,
  buildRawPhotosZip,
  triggerBlobDownload
} from '../../frame-export/services/canvasUtils';
import toast from 'react-hot-toast';

export const resolvePhotoUrl = sharedResolvePhotoUrl;
export const loadImage = loadSafeCanvasImage;

export const generateExcelDownload = (
  list: Submission[],
  programs: Program[],
  onClose: () => void
) => {
  const rows = [
    [
      'Registration ID',
      'Husband Name',
      'Husband Mobile',
      'Husband Email',
      'Wife Name',
      'Wife Mobile',
      'Wife Email',
      'Surname',
      'Primary Phone',
      'Anniversary Date',
      'Zone Tier',
      'Program Name',
      'Program Date',
      'Pass Fee (INR)',
      'Payment Status',
      'Payment ID / Method',
      'Gate Attendance',
      'Registration Type',
      'Created Date'
    ],
    ...list.map((s) => {
      const programObj = programs.find(
        (p) => p.id === s.programId || p.slug === s.programId || p.date === s.programDate
      );
      const dynamicPrice = programObj?.price !== undefined ? programObj.price : 1500;
      const isVip = s.inquiryId?.startsWith('IP') || Boolean((s as any).isVip);
      const amt = s.payment?.amount !== undefined ? s.payment.amount : (s.zonePrice || (isVip ? 0 : dynamicPrice));

      const hName = s.husband?.name || s.husbandName || '';
      const hMobile = s.husband?.mobile || s.husband?.phone || '';
      const hEmail = s.husband?.email || '';

      const wName = s.wife?.name || s.wifeName || '';
      const wMobile = s.wife?.mobile || s.wife?.phone || '';
      const wEmail = s.wife?.email || '';

      return [
        s.inquiryId,
        `"${hName.replace(/"/g, '""')}"`,
        `'${hMobile}`,
        `"${hEmail.replace(/"/g, '""')}"`,
        `"${wName.replace(/"/g, '""')}"`,
        `'${wMobile}`,
        `"${wEmail.replace(/"/g, '""')}"`,
        `"${(s.surname || '').replace(/"/g, '""')}"`,
        `'${s.phoneNumber}`,
        formatToDDMMYYYY(s.anniversaryDate),
        `"${(s.zoneName || 'Standard').replace(/"/g, '""')}"`,
        `"${(s.programName || '').replace(/"/g, '""')}"`,
        formatToDDMMYYYY(s.programDate),
        amt,
        s.payment?.status || s.status || 'pending',
        s.payment?.utr ? `UTR: ${s.payment.utr}` : (s.payment?.razorpayPaymentId || s.payment?.paymentId || s.payment?.provider || 'Online'),
        s.attendance || 'unmarked',
        isVip ? 'VIP / Honorary Pass' : 'Online Couple Pass',
        s.createdAt ? formatToDDMMYYYY(s.createdAt) : ''
      ];
    })
  ];

  const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + rows.map((r) => r.join(',')).join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `EDKL_Registrations_Export_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  onClose();
};

export const generatePdfPrintView = (
  list: Submission[],
  programs: Program[],
  exportProgramId: string,
  onClose: () => void
) => {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast.error('Pop-up blocked. Please allow pop-ups for this site to generate the PDF report.');
    return;
  }

  const isAllBatches = !exportProgramId || exportProgramId === 'all';
  const progName = !isAllBatches
    ? programs.find((p) => p.id === exportProgramId)?.name || exportProgramId
    : 'All Seminar Batches (Consolidated Master List)';

  const progObj = programs.find((p) => p.id === exportProgramId);
  const progDate = progObj?.date ? formatToDDMMYYYY(progObj.date) : '';
  const progVenue = progObj?.venue || '';

  const extractNumericToken = (token?: string) => {
    if (!token) return 0;
    const match = token.match(/(\d+)$/);
    return match ? parseInt(match[1], 10) : 0;
  };

  const escapeHtml = (str?: string) => {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  const sortSubmissions = (arr: Submission[]) => {
    return [...arr].sort((a, b) => {
      if (isAllBatches) {
        const dateA = a.programDate || '';
        const dateB = b.programDate || '';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        const progA = a.programName || a.programId || '';
        const progB = b.programName || b.programId || '';
        if (progA !== progB) return progA.localeCompare(progB);
      }
      return extractNumericToken(a.inquiryId) - extractNumericToken(b.inquiryId);
    });
  };

  const regularList = sortSubmissions(list.filter((s) => !s.inquiryId?.includes('IP')));
  const ipList = sortSubmissions(list.filter((s) => s.inquiryId?.includes('IP')));

  const PAGE_SIZE = 50;
  const chunk = <T,>(arr: T[], size: number): T[][] => {
    const res: T[][] = [];
    for (let i = 0; i < arr.length; i += size) {
      res.push(arr.slice(i, i + size));
    }
    return res;
  };

  const regularPages = chunk(regularList, PAGE_SIZE);
  const ipPages = chunk(ipList, PAGE_SIZE);
  const totalPages = regularPages.length + ipPages.length || 1;

  let pagesHtml = '';
  let globalPageNum = 1;

  const renderPageSection = (
    pages: Submission[][],
    sectionTitle: string,
    badgeClass: string
  ) => {
    pages.forEach((pageItems) => {
      const firstToken = pageItems[0]?.inquiryId || '';
      const lastToken = pageItems[pageItems.length - 1]?.inquiryId || '';

      pagesHtml += `
        <div class="page">
          <div class="header">
            <div class="header-left">
              <h1>Ek Duje Ke Liye</h1>
              <p>${escapeHtml(progVenue || progName)}${progDate ? ` &bull; ${escapeHtml(progDate)}` : ''}</p>
            </div>
            <div class="header-right">
              <span class="badge ${badgeClass}">${sectionTitle} (${escapeHtml(firstToken)} - ${escapeHtml(lastToken)})</span>
              <div class="page-info">Page ${globalPageNum} of ${totalPages}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th class="col-token" style="text-align: center;">Registration Number</th>
                <th class="col-husband">Husband Name</th>
                <th class="col-wife">Wife Name</th>
                <th class="col-surname">Surname</th>
                <th class="col-mobile" style="text-align: center;">Mobile Number</th>
              </tr>
            </thead>
            <tbody>
      `;

      pageItems.forEach((item) => {
        const husband = escapeHtml(item.husbandName || (item as any).partner1Name || '-');
        const wife = escapeHtml(item.wifeName || (item as any).partner2Name || '-');
        const surname = escapeHtml(item.surname && item.surname !== '.' ? item.surname : '');
        const phone = escapeHtml(item.phoneNumber || '-');
        const token = escapeHtml(item.inquiryId || '-');
        const isIp = token.includes('IP');
        const eventLabel = item.programName || '';
        const eventDate = item.programDate ? formatToDDMMYYYY(item.programDate) : '';

        pagesHtml += `
          <tr>
            <td class="col-token ${isIp ? 'token-ip' : 'token-regular'}">
              <div style="font-weight:700;">${token}</div>
              ${isAllBatches && (eventLabel || eventDate) ? `<div style="font-size:7.5px;color:#64748b;font-weight:600;font-family:sans-serif;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(eventLabel)}${eventDate ? ` &bull; ${escapeHtml(eventDate)}` : ''}</div>` : ''}
            </td>
            <td class="col-husband">${husband}</td>
            <td class="col-wife">${wife}</td>
            <td class="col-surname">${surname}</td>
            <td class="col-mobile">${phone}</td>
          </tr>
        `;
      });

      pagesHtml += `
            </tbody>
          </table>
        </div>
      `;
      globalPageNum++;
    });
  };

  if (regularPages.length > 0) {
    renderPageSection(regularPages, 'REGULAR', 'badge-regular');
  }
  if (ipPages.length > 0) {
    renderPageSection(ipPages, 'IP REGISTRATIONS', 'badge-ip');
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Ek Duje Ke Liye (${progDate || progName})</title>
      <style>
        @page {
          size: A4 portrait;
          margin: 8mm 8mm 8mm 8mm;
        }
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        body {
          margin: 0;
          padding: 0;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          color: #0f172a;
          background: #ffffff;
          font-size: 10px;
        }
        .page {
          width: 100%;
          height: 280mm;
          max-height: 280mm;
          page-break-after: always;
          break-after: page;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          overflow: hidden;
        }
        .page:last-child {
          page-break-after: avoid;
          break-after: avoid;
        }
        .header {
          border-bottom: 2px solid #be123c;
          padding-bottom: 4px;
          margin-bottom: 5px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
        }
        .header-left h1 {
          margin: 0;
          font-size: 15px;
          font-weight: 900;
          color: #881337;
          letter-spacing: 0.5px;
          text-transform: uppercase;
        }
        .header-left p {
          margin: 2px 0 0 0;
          font-size: 9.5px;
          color: #475569;
          font-weight: 600;
        }
        .header-right {
          text-align: right;
        }
        .badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 9px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .badge-regular {
          background-color: #ffe4e6;
          color: #9f1239;
          border: 1px solid #fecdd3;
        }
        .badge-ip {
          background-color: #fef3c7;
          color: #92400e;
          border: 1px solid #fde68a;
        }
        .page-info {
          font-size: 9px;
          color: #64748b;
          font-weight: 700;
          margin-top: 2px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
        }
        th {
          background-color: #f1f5f9;
          color: #0f172a;
          font-weight: 800;
          font-size: 9px;
          text-transform: uppercase;
          letter-spacing: 0.3px;
          padding: 3.5px 6px;
          border: 1px solid #94a3b8;
          text-align: left;
        }
        td {
          padding: 2.6px 6px;
          border: 1px solid #cbd5e1;
          font-size: 9.5px;
          line-height: 1.15;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        tr:nth-child(even) {
          background-color: #f8fafc;
        }
        .col-token {
          width: 20%;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-weight: 800;
          text-align: center;
        }
        .token-regular {
          color: #be123c;
        }
        .token-ip {
          color: #b45309;
        }
        .col-husband {
          width: 24%;
          font-weight: 700;
          color: #0f172a;
        }
        .col-wife {
          width: 24%;
          font-weight: 700;
          color: #0f172a;
        }
        .col-surname {
          width: 16%;
          color: #334155;
          font-weight: 600;
        }
        .col-mobile {
          width: 16%;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          text-align: center;
          font-weight: 700;
          color: #1e293b;
        }
        .print-btn-bar {
          position: fixed;
          top: 12px;
          right: 12px;
          z-index: 9999;
          background: #ffffff;
          padding: 8px 12px;
          border-radius: 10px;
          box-shadow: 0 4px 15px rgba(0,0,0,0.15);
          border: 1px solid #e2e8f0;
        }
        .print-btn {
          background: #be123c;
          color: #ffffff;
          border: none;
          padding: 8px 16px;
          font-weight: 800;
          font-size: 12px;
          border-radius: 6px;
          cursor: pointer;
        }
        @media print {
          .print-btn-bar {
            display: none !important;
          }
        }
      </style>
    </head>
    <body>
      <div class="print-btn-bar">
        <button class="print-btn" onclick="window.print()">Print / Save as PDF (${totalPages} Pages, 50/Page)</button>
      </div>
      ${pagesHtml}
    </body>
    </html>
  `);
  printWindow.document.close();
  onClose();
};

export const handleDownloadFramedZip = async (
  list: Submission[],
  progName: string,
  setProgress: (msg: string) => void,
  onClose: () => void,
  options?: {
    reexportedIds?: string[];
    duplicateOverrideConfirmed?: boolean;
  }
) => {
  const photosList = list.filter((sub) => sub.couplePhoto && !sub.couplePhoto.includes('sample_couple'));
  if (photosList.length === 0) {
    toast.error('No registrations with couple photos found for the selected filters.');
    return;
  }

  const result = await buildFramedPhotosZip({
    submissions: photosList,
    programName: progName,
    format: 'jpeg',
    concurrency: 4,
    allowMissingPhotos: false,
    onProgress: (_pct, msg) => setProgress(msg)
  });

  setProgress('Downloading...');
  const blobUrl = triggerBlobDownload(result.zipBlob, result.zipFilename);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {}
  }, 15000);

  const failedIds = result.failedItems.map((f) => f.inquiryId);
  if (result.exportedIds.length > 0) {
    const firstProgramId = photosList.find((s) => s.programId && s.programId !== 'all')?.programId;
    registrationsApi
      .markFramesExported(result.exportedIds, undefined, 'EXPORTED', {
        filename: result.zipFilename,
        programId: firstProgramId,
        format: result.format,
        failedIds,
        totalAttempted: photosList.length,
        reexportedIds: options?.reexportedIds,
        duplicateOverrideConfirmed: options?.duplicateOverrideConfirmed
      })
      .catch(console.error);
  }

  if (failedIds.length > 0) {
    toast.success(`Exported ${result.exportedIds.length} framed photos (${failedIds.length} skipped due to failed image loads).`);
  } else {
    toast.success(`Exported ${result.exportedIds.length} framed photos and printing manifest!`);
  }
  onClose();
};

export const handleDownloadRawZip = async (
  list: Submission[],
  progName: string,
  setProgress: (msg: string) => void,
  onClose: () => void
) => {
  const photosList = list.filter((sub) => sub.couplePhoto && !sub.couplePhoto.includes('sample_couple'));
  if (photosList.length === 0) {
    toast.error('No registrations with couple photos found for the selected filters.');
    return;
  }

  const result = await buildRawPhotosZip({
    submissions: photosList,
    programName: progName,
    concurrency: 6,
    onProgress: (_pct, msg) => setProgress(msg)
  });

  setProgress('Downloading...');
  const blobUrl = triggerBlobDownload(result.zipBlob, result.zipFilename);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {}
  }, 15000);

  toast.success(`Raw photos ZIP downloaded (${result.exportedIds.length} photos)!`);
  onClose();
};

export const handleDownloadInvitationCardsZip = async (
  list: Submission[],
  progName: string,
  setProgress: (msg: string) => void,
  onClose: () => void
) => {
  const skippedMissing = list.filter((sub) => isMissingCouplePhoto(sub));
  const withPhotos = list.filter((sub) => !isMissingCouplePhoto(sub));

  if (withPhotos.length === 0) {
    toast.error(`All ${list.length} selected registrations are missing couple photos.`);
    return;
  }

  // Ensure up-to-date rendered card URLs in bounded backend batches (skips re-rendering cached hashes)
  const resolvedCardUrlMap = new Map<string, string>();
  const BATCH_SIZE = 40;
  for (let i = 0; i < withPhotos.length; i += BATCH_SIZE) {
    const chunk = withPhotos.slice(i, i + BATCH_SIZE);
    setProgress(
      `Preparing invitation cards ${Math.min(i + chunk.length, withPhotos.length)} of ${withPhotos.length}...`
    );
    try {
      const res = await registrationsApi.ensureInvitationCardsBatch(
        chunk.map((s) => s.inquiryId),
        true
      );
      for (const item of res.cards || []) {
        if (item.inquiryId && item.invitationCardUrl) {
          resolvedCardUrlMap.set(item.inquiryId, item.invitationCardUrl);
        }
      }
    } catch {
      // Fall back to cached invitationCardUrl or authenticated /card.jpg endpoint per item below
    }
  }

  const zip = new JSZip();
  const downloadedIds: string[] = [];
  const failedItems: Array<{ inquiryId: string; coupleName: string; reason: string }> = [];
  const manifestRows: Array<{ file: string; inquiryId: string; coupleName: string; phone: string; tier: string }> = [];
  let completed = 0;

  const CONCURRENCY = 8;
  for (let i = 0; i < withPhotos.length; i += CONCURRENCY) {
    const chunk = withPhotos.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (sub) => {
        const coupleName = [
          sub.husbandName && sub.wifeName ? `${sub.husbandName} & ${sub.wifeName}` : sub.husbandName || sub.wifeName || '',
          sub.surname || ''
        ]
          .filter(Boolean)
          .join(' ')
          .trim();

        try {
          const rawUrl =
            resolvedCardUrlMap.get(sub.inquiryId) ||
            sub.invitationCardUrl ||
            `/api/invitations/${encodeURIComponent(sub.inquiryId)}/card.jpg`;

          const cardUrl = rawUrl.startsWith('http')
            ? rawUrl
            : `${API_BASE_URL}${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;

          const blob = await fetchImageBlobCorsSafe(cardUrl);
          if (!blob || blob.size < 1000) {
            failedItems.push({ inquiryId: sub.inquiryId, coupleName, reason: 'empty_card' });
            return;
          }

          const safeCouple = (coupleName || 'Couple').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
          const filename = `${sub.inquiryId}_${safeCouple || 'Couple'}.jpg`;
          zip.file(filename, blob);
          downloadedIds.push(sub.inquiryId);
          manifestRows.push({
            file: filename,
            inquiryId: sub.inquiryId,
            coupleName: coupleName || 'Couple',
            phone: getBestContactPhone(sub) || sub.phoneNumber || '',
            tier: sub.zoneName || 'Standard'
          });
        } catch {
          failedItems.push({ inquiryId: sub.inquiryId, coupleName, reason: 'download_failed' });
        } finally {
          completed++;
          setProgress(`Downloading invitation card ${completed} of ${withPhotos.length} (${sub.inquiryId})...`);
        }
      })
    );
  }

  if (downloadedIds.length === 0) {
    throw new Error('Could not download any invitation cards for the selected registrations.');
  }

  manifestRows.sort((a, b) => a.inquiryId.localeCompare(b.inquiryId, undefined, { numeric: true }));
  let manifestCsv = '\uFEFFFile,Token ID,Couple Name,Mobile,Tier\n';
  for (const row of manifestRows) {
    manifestCsv += `"${row.file.replace(/"/g, '""')}","${row.inquiryId.replace(/"/g, '""')}","${row.coupleName.replace(/"/g, '""')}","'${row.phone}","${row.tier.replace(/"/g, '""')}"\n`;
  }
  zip.file('Invitation_Manifest.csv', manifestCsv);

  if (skippedMissing.length > 0 || failedItems.length > 0) {
    let skippedCsv = '\uFEFFToken ID,Couple Name,Status,Tier,Mobile,Reason,Photo Upload Link,WhatsApp Request Link\n';
    for (const sub of skippedMissing) {
      const coupleName = [
        sub.husbandName && sub.wifeName ? `${sub.husbandName} & ${sub.wifeName}` : sub.husbandName || sub.wifeName || '',
        sub.surname || ''
      ]
        .filter(Boolean)
        .join(' ')
        .trim();
      const phone = getBestContactPhone(sub) || sub.phoneNumber || '';
      const photoLink = `https://www.ekdujekeliye.in/photo/${encodeURIComponent(sub.inquiryId)}`;
      const waLink = getMissingPhotoWhatsAppUrl(sub, phone);
      skippedCsv += `"${sub.inquiryId}","${coupleName.replace(/"/g, '""')}","${sub.status}","${(sub.zoneName || '').replace(/"/g, '""')}","'${phone}","missing_photo","${photoLink}","${waLink}"\n`;
    }
    for (const f of failedItems) {
      const photoLink = `https://www.ekdujekeliye.in/photo/${encodeURIComponent(f.inquiryId)}`;
      skippedCsv += `"${f.inquiryId}","${f.coupleName.replace(/"/g, '""')}","","","",'${f.reason}',"${photoLink}",""\n`;
    }
    zip.file('Skipped_Missing_Photo_Links.csv', skippedCsv);
  }

  setProgress('Packaging Invitation Cards ZIP...');
  const zipBlob = await zip.generateAsync(
    { type: 'blob', mimeType: 'application/zip', compression: 'STORE' },
    (meta) => {
      setProgress(`Packaging ZIP: ${Math.round(meta.percent)}%`);
    }
  );

  const safePrefix = (progName || 'Event').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const blobUrl = triggerBlobDownload(zipBlob, `${safePrefix}_invitation_cards.zip`);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {}
  }, 15000);

  const skippedNotice = skippedMissing.length > 0 ? ` (${skippedMissing.length} missing-photo skipped into CSV)` : '';
  const failedNotice = failedItems.length > 0 ? `, ${failedItems.length} failed` : '';
  toast.success(`Downloaded ${downloadedIds.length} invitation cards${skippedNotice}${failedNotice}!`);
  onClose();
};
