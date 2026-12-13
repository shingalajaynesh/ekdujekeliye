import { Submission } from '../../../../../types';
import { Program } from '../../../../../types/event';
import { formatToDDMMYYYY } from '../../../../../utils/dateFormat';

export const CHECK_IN_PAGE_SIZE = 50;

export interface CheckInCategorySection {
  key: string;
  label: string;
  isIp: boolean;
  totalCount: number;
  categoryOrder: number;
  pages: Submission[][];
}

export interface CheckInPdfPlan {
  sections: CheckInCategorySection[];
  totalRecords: number;
  totalPages: number;
  hasIp: boolean;
}

export function isIpRegistration(sub: Pick<Submission, 'inquiryId'>): boolean {
  const token = String(sub.inquiryId || '').trim();
  if (!token) return false;
  return /(^|-)IP(-|$)/i.test(token) || token.toUpperCase().includes('IP');
}

export function extractNumericToken(token?: string): number {
  if (!token) return 0;
  const match = String(token).match(/(\d+)$/);
  return match ? parseInt(match[1], 10) : 0;
}

function normalizeZoneCompareName(name?: string): string {
  return String(name || '')
    .replace(/\([^)]*\)/g, '')
    .trim()
    .toLowerCase();
}

export function chunkItems<T>(arr: T[], size = CHECK_IN_PAGE_SIZE): T[][] {
  if (!arr.length) return [];
  const res: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    res.push(arr.slice(i, i + size));
  }
  return res;
}

/**
 * Groups check-in registrations dynamically by event category first (preserving Event.zones order:
 * 1st, 2nd, 3rd, 4th, 5th...) and places IP registrations strictly last.
 * If there are no IP registrations, the IP section is omitted.
 */
export function buildCheckInPdfPlan(
  list: Submission[],
  programs: Program[],
  exportProgramId?: string
): CheckInPdfPlan {
  const isAllBatches = !exportProgramId || exportProgramId === 'all';
  const selectedProg = !isAllBatches
    ? programs.find((p) => p.id === exportProgramId || p.slug === exportProgramId)
    : undefined;

  const sortBucket = (arr: Submission[]) =>
    [...arr].sort((a, b) => {
      if (isAllBatches) {
        const dateA = a.programDate || '';
        const dateB = b.programDate || '';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        const progA = a.programName || a.programId || '';
        const progB = b.programName || b.programId || '';
        if (progA !== progB) return progA.localeCompare(progB);
      }
      const numDiff = extractNumericToken(a.inquiryId) - extractNumericToken(b.inquiryId);
      if (numDiff !== 0) return numDiff;
      return String(a.inquiryId || '').localeCompare(String(b.inquiryId || ''), undefined, { numeric: true });
    });

  const nonIpItems = list.filter((s) => !isIpRegistration(s));
  const ipItems = list.filter((s) => isIpRegistration(s));

  // Build ordered configured zone definitions from the selected event (or merged zone catalog for All Batches)
  const configuredZones: Array<{ id: string; name: string; price?: number }> = [];
  const seenZoneKeys = new Set<string>();
  const addConfiguredZones = (zones?: Program['zones']) => {
    for (const z of zones || []) {
      const normName = normalizeZoneCompareName(z.name);
      const dedupeKey = `${z.id || ''}|${normName}`;
      if (!normName && !z.id) continue;
      if (seenZoneKeys.has(dedupeKey)) continue;
      seenZoneKeys.add(dedupeKey);
      configuredZones.push({ id: z.id, name: z.name, price: z.price });
    }
  };

  if (selectedProg?.zones?.length) {
    addConfiguredZones(selectedProg.zones);
  } else {
    for (const p of programs) {
      if (p.zones?.length) addConfiguredZones(p.zones);
    }
  }

  const buckets = new Map<string, { key: string; label: string; order: number; items: Submission[] }>();

  for (const item of nonIpItems) {
    const rawZoneId = String(item.zoneId || '').trim();
    const rawZoneName = String(item.zoneName || '').trim();
    const normItemName = normalizeZoneCompareName(rawZoneName);

    let matchedIdx = -1;
    if (configuredZones.length > 0) {
      matchedIdx = configuredZones.findIndex(
        (z) =>
          (rawZoneId && z.id && z.id === rawZoneId) ||
          (normItemName && normalizeZoneCompareName(z.name) === normItemName)
      );
    }

    let bucketKey: string;
    let bucketLabel: string;
    let bucketOrder: number;

    if (matchedIdx !== -1) {
      const z = configuredZones[matchedIdx];
      bucketKey = `zone:${z.id || normalizeZoneCompareName(z.name)}`;
      bucketLabel = z.name;
      bucketOrder = matchedIdx;
    } else if (rawZoneName) {
      bucketKey = `custom:${normalizeZoneCompareName(rawZoneName) || rawZoneName.toLowerCase()}`;
      bucketLabel = rawZoneName.replace(/\([^)]*\)/g, '').trim() || rawZoneName;
      bucketOrder = 1000;
    } else {
      bucketKey = 'custom:general';
      bucketLabel = 'Standard Pass';
      bucketOrder = 2000;
    }

    const existing = buckets.get(bucketKey);
    if (existing) {
      existing.items.push(item);
    } else {
      buckets.set(bucketKey, {
        key: bucketKey,
        label: bucketLabel,
        order: bucketOrder,
        items: [item]
      });
    }
  }

  const orderedCategoryBuckets = Array.from(buckets.values())
    .filter((b) => b.items.length > 0)
    .sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.label.localeCompare(b.label);
    });

  const sections: CheckInCategorySection[] = [];
  orderedCategoryBuckets.forEach((bucket, idx) => {
    const sorted = sortBucket(bucket.items);
    sections.push({
      key: bucket.key,
      label: bucket.label,
      isIp: false,
      totalCount: sorted.length,
      categoryOrder: idx + 1,
      pages: chunkItems(sorted, CHECK_IN_PAGE_SIZE)
    });
  });

  if (ipItems.length > 0) {
    const sortedIp = sortBucket(ipItems);
    sections.push({
      key: 'ip-registrations',
      label: 'IP Registrations',
      isIp: true,
      totalCount: sortedIp.length,
      categoryOrder: sections.length + 1,
      pages: chunkItems(sortedIp, CHECK_IN_PAGE_SIZE)
    });
  }

  const totalPages = sections.reduce((sum, sec) => sum + sec.pages.length, 0);

  return {
    sections,
    totalRecords: list.length,
    totalPages: Math.max(1, totalPages),
    hasIp: ipItems.length > 0
  };
}

function escapeHtml(str?: string): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const CATEGORY_BADGE_STYLES = [
  'background-color: #ffe4e6; color: #9f1239; border: 1px solid #fecdd3;', // Cat 1 (Rose/Warm)
  'background-color: #e0e7ff; color: #3730a3; border: 1px solid #c7d2fe;', // Cat 2 (Indigo/Pure)
  'background-color: #dcfce7; color: #166534; border: 1px solid #bbf7d0;', // Cat 3 (Emerald)
  'background-color: #f3e8ff; color: #6b21a8; border: 1px solid #e9d5ff;', // Cat 4 (Purple)
  'background-color: #e0f2fe; color: #075985; border: 1px solid #bae6fd;'  // Cat 5 (Sky)
];

const IP_BADGE_STYLE =
  'background-color: #fef3c7; color: #92400e; border: 1px solid #fcd34d;';

export function buildCheckInPdfHtml({
  list,
  programs,
  exportProgramId = '',
  autoPrintToolbar = true
}: {
  list: Submission[];
  programs: Program[];
  exportProgramId?: string;
  autoPrintToolbar?: boolean;
}): { html: string; plan: CheckInPdfPlan } {
  const isAllBatches = !exportProgramId || exportProgramId === 'all';
  const progObj = !isAllBatches
    ? programs.find((p) => p.id === exportProgramId || p.slug === exportProgramId)
    : undefined;

  const progName = !isAllBatches
    ? progObj?.name || exportProgramId
    : 'All Seminar Batches (Master Check-In List)';
  const progDate = progObj?.date ? formatToDDMMYYYY(progObj.date) : '';
  const progVenue = progObj?.venue || '';

  const plan = buildCheckInPdfPlan(list, programs, exportProgramId);

  let pagesHtml = '';
  let globalPageNum = 1;

  plan.sections.forEach((sec, secIdx) => {
    const badgeStyle = sec.isIp
      ? IP_BADGE_STYLE
      : CATEGORY_BADGE_STYLES[secIdx % CATEGORY_BADGE_STYLES.length];
    const sectionPrefix = sec.isIp ? 'IP' : `${sec.categoryOrder}. ${sec.label}`;
    const showCategoryIndex = !sec.isIp && plan.sections.filter((s) => !s.isIp).length > 1;
    const badgeTitle = showCategoryIndex ? sectionPrefix : sec.label;

    sec.pages.forEach((pageItems, pageIdxInSec) => {
      const firstToken = pageItems[0]?.inquiryId || '';
      const lastToken = pageItems[pageItems.length - 1]?.inquiryId || '';
      const startRowNum = pageIdxInSec * CHECK_IN_PAGE_SIZE + 1;
      const categoryPageSummary =
        sec.pages.length > 1
          ? `${sec.label} Pg ${pageIdxInSec + 1}/${sec.pages.length} (${sec.totalCount} total)`
          : `${sec.label} (${sec.totalCount} total)`;

      pagesHtml += `
        <div class="page">
          <div class="header">
            <div class="header-left">
              <h1>Ek Duje Ke Liye &mdash; Check-In Roster</h1>
              <p>${escapeHtml(progVenue || progName)}${progDate ? ` &bull; ${escapeHtml(progDate)}` : ''}</p>
            </div>
            <div class="header-right">
              <span class="badge" style="${badgeStyle}">${escapeHtml(badgeTitle)} (${escapeHtml(firstToken)} &ndash; ${escapeHtml(lastToken)} &bull; ${pageItems.length} Passes)</span>
              <div class="page-info">${escapeHtml(categoryPageSummary)} &bull; Page ${globalPageNum} of ${plan.totalPages}</div>
            </div>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th class="col-idx">#</th>
                  <th class="col-token">Registration No.</th>
                  <th class="col-husband">Husband Name</th>
                  <th class="col-wife">Wife Name</th>
                  <th class="col-surname">Surname</th>
                  <th class="col-mobile">Mobile Number</th>
                </tr>
              </thead>
              <tbody>
      `;

      pageItems.forEach((item, rowOffset) => {
        const husband = escapeHtml(item.husbandName || (item as unknown as Record<string, string>).partner1Name || '-');
        const wife = escapeHtml(item.wifeName || (item as unknown as Record<string, string>).partner2Name || '-');
        const surname = escapeHtml(item.surname && item.surname !== '.' ? item.surname : '');
        const phone = escapeHtml(item.phoneNumber || '-');
        const token = escapeHtml(item.inquiryId || '-');
        const rowNum = startRowNum + rowOffset;
        const eventLabel = item.programName || '';
        const eventDate = item.programDate ? formatToDDMMYYYY(item.programDate) : '';

        pagesHtml += `
          <tr>
            <td class="col-idx">${rowNum}</td>
            <td class="col-token ${sec.isIp ? 'token-ip' : 'token-regular'}">
              <div class="token-main">${token}</div>
              ${isAllBatches && (eventLabel || eventDate) ? `<div class="token-sub">${escapeHtml(eventLabel)}${eventDate ? ` &bull; ${escapeHtml(eventDate)}` : ''}</div>` : ''}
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
        </div>
      `;
      globalPageNum++;
    });
  });

  const toolbarHtml = autoPrintToolbar
    ? `
      <div class="print-btn-bar">
        <button class="print-btn" onclick="window.print()">Print / Save PDF (${plan.totalPages} Pages &bull; ${plan.totalRecords} Passes)</button>
      </div>
    `
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Ek Duje Ke Liye Check-In Roster (${escapeHtml(progDate || progName)})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 6mm 7mm;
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
    }
    .page {
      width: 100%;
      height: 284mm;
      max-height: 284mm;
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
      min-height: 11.5mm;
      max-height: 13mm;
      border-bottom: 1.8px solid #be123c;
      padding-bottom: 1.2mm;
      margin-bottom: 1.3mm;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 8px;
      flex-shrink: 0;
    }
    .header-left {
      min-width: 0;
    }
    .header-left h1 {
      margin: 0;
      font-size: 14px;
      font-weight: 900;
      color: #881337;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      line-height: 1.1;
    }
    .header-left p {
      margin: 1.5px 0 0 0;
      font-size: 9.5px;
      color: #475569;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .header-right {
      text-align: right;
      flex-shrink: 0;
    }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.35px;
      line-height: 1.2;
    }
    .page-info {
      font-size: 9px;
      color: #475569;
      font-weight: 700;
      margin-top: 2px;
    }
    .table-wrap {
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    thead tr {
      height: 6.5mm;
    }
    th {
      background-color: #f1f5f9;
      color: #0f172a;
      font-weight: 800;
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      padding: 1mm 1.8mm;
      border: 1px solid #94a3b8;
      text-align: left;
      vertical-align: middle;
    }
    th.col-idx,
    th.col-token,
    th.col-mobile {
      text-align: center;
    }
    body.all-batches .token-main {
      font-size: 9.2px;
      line-height: 1.05;
    }
    tbody tr {
      height: 5.22mm;
      max-height: 5.22mm;
    }
    td {
      height: 5.22mm;
      max-height: 5.22mm;
      padding: 0 1.8mm;
      border: 1px solid #cbd5e1;
      font-size: 11px;
      line-height: 1.12;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      vertical-align: middle;
    }
    tbody tr:nth-child(even) {
      background-color: #f8fafc;
    }
    .col-idx {
      width: 5.5%;
      text-align: center;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 9.5px;
      font-weight: 700;
      color: #64748b;
    }
    .col-token {
      width: 19.5%;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-weight: 800;
      text-align: center;
      font-size: 11.2px;
    }
    .token-main {
      line-height: 1.1;
    }
    .token-sub {
      font-size: 7.2px;
      color: #64748b;
      font-weight: 600;
      font-family: sans-serif;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .token-regular {
      color: #9f1239;
    }
    .token-ip {
      color: #92400e;
    }
    .col-husband {
      width: 23%;
      font-weight: 700;
      color: #0f172a;
    }
    .col-wife {
      width: 23%;
      font-weight: 700;
      color: #0f172a;
    }
    .col-surname {
      width: 13.5%;
      color: #334155;
      font-weight: 600;
    }
    .col-mobile {
      width: 15.5%;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      text-align: center;
      font-weight: 700;
      color: #0f172a;
      font-size: 11px;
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
    @media screen {
      body {
        background: #e2e8f0;
        padding: 16px 0;
      }
      .page {
        width: 210mm;
        margin: 0 auto 14px auto;
        padding: 6mm 7mm;
        height: 297mm;
        max-height: 297mm;
        background: #ffffff;
        box-shadow: 0 4px 16px rgba(15, 23, 42, 0.12);
      }
    }
    @media print {
      .print-btn-bar {
        display: none !important;
      }
    }
  </style>
</head>
<body class="${isAllBatches ? 'all-batches' : ''}">
  ${toolbarHtml}
  ${pagesHtml}
</body>
</html>`;

  return { html, plan };
}
