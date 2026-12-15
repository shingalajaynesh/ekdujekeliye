import JSZip from 'jszip';
import { API_BASE_URL } from '../../../../../config';
import { registrationsApi } from '../../../../../services/admin/registrationsApi';
import { Submission } from '../../../../../types';
import { Program } from '../../../../../types/event';
import { formatToDDMMYYYY } from '../../../../../utils/dateFormat';
import { fetchImageBlobCorsSafe } from '../../../../../utils/canvasMediaDownload';
import { isMissingCouplePhoto, getBestContactPhone, getMissingPhotoWhatsAppUrl } from '../../../registrations/types';
import { buildCheckInPdfHtml } from './checkInPdfPrint';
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
      'Seat Number',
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
        s.seatNumber || '',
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

  const { html } = buildCheckInPdfHtml({
    list,
    programs,
    exportProgramId,
    autoPrintToolbar: true
  });

  printWindow.document.open();
  printWindow.document.write(html);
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
