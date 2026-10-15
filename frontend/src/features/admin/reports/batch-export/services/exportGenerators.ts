import JSZip from 'jszip';
import { API_BASE_URL } from '../../../../../config';
import { registrationsApi } from '../../../../../services/admin/registrationsApi';
import { Submission } from '../../../../../types';
import { Program } from '../../../../../types/event';
import { getOptimizedPhotoUrl } from '../../../../../utils/mediaPresets';
import { formatToDDMMYYYY } from '../../../../../utils/dateFormat';
import { safeSessionStorage, safeLocalStorage } from '../../../../../utils/safeStorage';
import toast from 'react-hot-toast';

export const resolvePhotoUrl = (photoPath: string): string => {
  if (!photoPath) return '';
  if (photoPath.startsWith('data:') || photoPath.startsWith('http://') || photoPath.startsWith('https://')) {
    return photoPath;
  }
  if (
    photoPath.startsWith('/sample_couple.png') ||
    photoPath.startsWith('/logo.png') ||
    photoPath.startsWith('/frame_template.png') ||
    photoPath.startsWith('/card_template.png')
  ) {
    return photoPath;
  }
  return `${API_BASE_URL}${photoPath.startsWith('/') ? photoPath : `/${photoPath}`}`;
};

export const loadImage = async (src: string): Promise<HTMLImageElement | null> => {
  if (!src) return null;
  // Method 1: Fetch as safe blob to completely avoid canvas tainting
  try {
    const isInternal = src.startsWith('/') || src.includes('/api/');
    const headers: Record<string, string> = {};
    if (isInternal && typeof window !== 'undefined') {
      const activeAuth =
        safeSessionStorage.getItem('edkl_krishna_token') ||
        safeLocalStorage.getItem('edkl_krishna_token') ||
        safeSessionStorage.getItem('edkl_vidura_token') ||
        safeLocalStorage.getItem('edkl_vidura_token') ||
        safeSessionStorage.getItem('edkl_karna_token') ||
        safeLocalStorage.getItem('edkl_karna_token') ||
        safeSessionStorage.getItem('krishnaPassword') ||
        safeLocalStorage.getItem('krishnaPassword') ||
        safeSessionStorage.getItem('superAdminPassword') ||
        safeLocalStorage.getItem('superAdminPassword') ||
        safeSessionStorage.getItem('adminPassword') ||
        safeLocalStorage.getItem('adminPassword') ||
        safeSessionStorage.getItem('edkl_staff_token') ||
        safeLocalStorage.getItem('edkl_staff_token') ||
        '';
      if (activeAuth) {
        headers['Authorization'] = activeAuth.startsWith('Bearer ') ? activeAuth : `Bearer ${activeAuth}`;
      }
    }
    const res = await fetch(src, { mode: 'cors', credentials: isInternal ? 'include' : 'omit', headers });
    if (res.ok) {
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const img = new Image();
      const loaded = await new Promise<HTMLImageElement | null>((resolve) => {
        img.onload = () => resolve(img);
        img.onerror = () => {
          URL.revokeObjectURL(blobUrl);
          resolve(null);
        };
        img.src = blobUrl;
      });
      if (loaded) return loaded;
    }
  } catch (_) {}

  // Method 2: Anonymous crossOrigin Image
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      console.warn(`[Export Center] Unable to load image with CORS at: ${src}`);
      resolve(null);
    };
    img.src = src;
  });
};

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
  onClose: () => void
) => {
  const photosList = list.filter((sub) => sub.couplePhoto);
  if (photosList.length === 0) {
    toast.error('No registrations with couple photos found for the selected filters.');
    return;
  }

  setProgress('Loading frame template...');
  const frameImg = await loadImage('/frame_template.png');

  const canvas = document.createElement('canvas');
  canvas.width = frameImg?.naturalWidth || 768;
  canvas.height = frameImg?.naturalHeight || 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D canvas context');

  const startX = canvas.width * 0.08;
  const startY = canvas.height * 0.08;
  const drawWidth = canvas.width * 0.84;
  const drawHeight = canvas.height * 0.84;

  const zip = new JSZip();

  for (let i = 0; i < photosList.length; i++) {
    const sub = photosList[i];
    setProgress(`Framing photo ${i + 1} of ${photosList.length} (${sub.inquiryId})...`);

    try {
      const photoPath = sub.couplePhoto!;
      const fullPhotoUrl = getOptimizedPhotoUrl(resolvePhotoUrl(photoPath), 'large');
      const coupleImg = await loadImage(fullPhotoUrl);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (coupleImg) {
        const rotation = (((sub.photoRotate ?? 0) % 360) + 360) % 360;
        const isSideways = rotation === 90 || rotation === 270;
        const visualWidth = isSideways ? coupleImg.height : coupleImg.width;
        const visualHeight = isSideways ? coupleImg.width : coupleImg.height;
        const targetRatio = drawWidth / drawHeight;
        const imgRatio = visualWidth / visualHeight;
        let tempW = drawWidth;
        let tempH = drawHeight;
        let offsetX = 0;
        let offsetY = 0;

        if (imgRatio > targetRatio) {
          tempW = drawHeight * imgRatio;
          offsetX = -(tempW - drawWidth) / 2;
        } else {
          tempH = drawWidth / imgRatio;
          offsetY = -(tempH - drawHeight) / 2;
        }

        const zoom = sub.photoZoom ?? 1.0;
        const w = tempW * zoom;
        const h = tempH * zoom;
        const ox = offsetX - (w - tempW) / 2 + (sub.photoOffsetX ?? 0) * (canvas.width / 768);
        const oy = offsetY - (h - tempH) / 2 + (sub.photoOffsetY ?? 0) * (canvas.height / 1024);

        const centerX = startX + ox + w / 2;
        const centerY = startY + oy + h / 2;
        const drawImgW = isSideways ? h : w;
        const drawImgH = isSideways ? w : h;

        ctx.save();
        ctx.beginPath();
        ctx.rect(startX, startY, drawWidth, drawHeight);
        ctx.clip();

        ctx.translate(centerX, centerY);
        if (rotation !== 0) {
          ctx.rotate((rotation * Math.PI) / 180);
        }
        ctx.drawImage(coupleImg, -drawImgW / 2, -drawImgH / 2, drawImgW, drawImgH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(startX, startY, drawWidth, drawHeight);
        ctx.fillStyle = '#64748B';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Couple Photograph', canvas.width / 2, canvas.height / 2);
      }

      if (frameImg) {
        ctx.drawImage(frameImg, 0, 0, canvas.width, canvas.height);
      }

      ctx.save();
      ctx.fillStyle = '#7a0c0c';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sub.inquiryId, canvas.width / 2, canvas.height * 0.95);
      ctx.restore();

      let blob: Blob | null = null;
      try {
        blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
      } catch (_) {}

      const cleanHusband = (sub.husbandName || '').trim().replace(/\s+/g, '_');
      const cleanWife = (sub.wifeName || '').trim().replace(/\s+/g, '_');
      const cleanSurname = (sub.surname || '').trim().replace(/\s+/g, '_');
      const filename = `${sub.inquiryId}_${cleanHusband}_${cleanWife}_${cleanSurname}.png`.replace(
        /[^a-zA-Z0-9_.-]/g,
        '_'
      );

      if (blob) {
        zip.file(filename, blob);
      } else {
        const dataUrl = canvas.toDataURL('image/png');
        const base64Data = dataUrl.split(',')[1];
        zip.file(filename, base64Data, { base64: true });
      }
    } catch (err: any) {
      console.error('Error drawing framed photo for submission:', sub.inquiryId, err);
    }
  }

  let manifestCsv = '\uFEFFFile,Token ID,Name\n';
  photosList.forEach((sub) => {
    const cleanHusband = (sub.husbandName || '').trim().replace(/\s+/g, '_');
    const cleanWife = (sub.wifeName || '').trim().replace(/\s+/g, '_');
    const cleanSurname = (sub.surname || '').trim().replace(/\s+/g, '_');
    const filename = `${sub.inquiryId}_${cleanHusband}_${cleanWife}_${cleanSurname}.png`.replace(
      /[^a-zA-Z0-9_.-]/g,
      '_'
    );
    const coupleName = [
      sub.husbandName && sub.wifeName ? `${sub.husbandName} & ${sub.wifeName}` : sub.husbandName || sub.wifeName || '',
      sub.surname || ''
    ]
      .filter(Boolean)
      .join(' ')
      .trim();

    manifestCsv += `"${filename.replace(/"/g, '""')}","${(sub.inquiryId || '').replace(/"/g, '""')}","${coupleName.replace(
      /"/g,
      '""'
    )}"\n`;
  });
  zip.file(`Printing_Manifest_${progName.replace(/\s+/g, '_')}.csv`, manifestCsv);

  setProgress('Generating ZIP file...');
  const content = await zip.generateAsync({ type: 'blob' });

  setProgress('Downloading...');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(content);
  a.download = `${progName}_framed_photos.zip`.replace(/\s+/g, '_');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);

  const exportedIds = photosList.map((s) => s.inquiryId);
  registrationsApi.markFramesExported(exportedIds).catch(console.error);

  toast.success(`Exported ${photosList.length} framed photos and printing manifest!`);
  onClose();
};

export const handleDownloadRawZip = async (
  list: Submission[],
  progName: string,
  setProgress: (msg: string) => void,
  onClose: () => void
) => {
  const photosList = list.filter((sub) => sub.couplePhoto);
  if (photosList.length === 0) {
    toast.error('No registrations with couple photos found for the selected filters.');
    return;
  }

  const zip = new JSZip();

  for (let i = 0; i < photosList.length; i++) {
    const sub = photosList[i];
    setProgress(`Fetching raw photo ${i + 1} of ${photosList.length}...`);

    try {
      const photoPath = sub.couplePhoto!;
      const fullPhotoUrl = getOptimizedPhotoUrl(resolvePhotoUrl(photoPath), 'large');

      const isInternal = fullPhotoUrl.startsWith('/') || fullPhotoUrl.includes('/api/');
      const headers: Record<string, string> = {};
      if (isInternal && typeof window !== 'undefined') {
        const activeAuth =
          safeSessionStorage.getItem('edkl_krishna_token') ||
          safeLocalStorage.getItem('edkl_krishna_token') ||
          safeSessionStorage.getItem('edkl_vidura_token') ||
          safeLocalStorage.getItem('edkl_vidura_token') ||
          safeSessionStorage.getItem('edkl_karna_token') ||
          safeLocalStorage.getItem('edkl_karna_token') ||
          safeSessionStorage.getItem('krishnaPassword') ||
          safeLocalStorage.getItem('krishnaPassword') ||
          safeSessionStorage.getItem('superAdminPassword') ||
          safeLocalStorage.getItem('superAdminPassword') ||
          safeSessionStorage.getItem('adminPassword') ||
          safeLocalStorage.getItem('adminPassword') ||
          safeSessionStorage.getItem('edkl_staff_token') ||
          safeLocalStorage.getItem('edkl_staff_token') ||
          '';
        if (activeAuth) {
          headers['Authorization'] = activeAuth.startsWith('Bearer ') ? activeAuth : `Bearer ${activeAuth}`;
        }
      }

      const res = await fetch(fullPhotoUrl, { mode: 'cors', credentials: isInternal ? 'include' : 'omit', headers });
      if (!res.ok) throw new Error('Fetch failed');
      const blob = await res.blob();

      let ext = 'png';
      const contentType = res.headers.get('content-type');
      if (contentType) {
        if (contentType.includes('jpeg') || contentType.includes('jpg')) ext = 'jpg';
        else if (contentType.includes('png')) ext = 'png';
        else if (contentType.includes('webp')) ext = 'webp';
      }

      const filename = `${sub.inquiryId}.${ext}`;
      zip.file(filename, blob);
    } catch (err: any) {
      console.error('Error fetching raw photo for submission:', sub.inquiryId, err);
    }
  }

  setProgress('Generating ZIP file...');
  const content = await zip.generateAsync({ type: 'blob' });

  setProgress('Downloading...');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(content);
  a.download = `${progName}_raw_photos.zip`.replace(/\s+/g, '_');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast.success('Raw photos ZIP downloaded!');
  onClose();
};
