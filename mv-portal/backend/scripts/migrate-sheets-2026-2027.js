/**
 * Audited, Idempotent Google Sheet Export Migration Script (2026 Clean + 2027 + Inquiries)
 *
 * Defaults to DRY-RUN mode (parses & validates spreadsheets without touching MongoDB).
 * Pass --execute to upsert records into MV Portal's isolated MongoDB database.
 *
 * Usage:
 *   node scripts/migrate-sheets-2026-2027.js \
 *     --file2026 "path/to/2026.xlsx" \
 *     --file2027 "path/to/2027.xlsx" \
 *     [--scale-shorthand] \
 *     [--execute]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import readXlsxFile from 'read-excel-file/node';

async function loadWorkbookSheetMap(filePath) {
  const sheets = await readXlsxFile(filePath, { trim: false });
  const map = new Map();
  const names = [];
  for (const entry of sheets) {
    map.set(entry.sheet, entry.data || []);
    names.push(entry.sheet);
  }
  return { names, map };
}
import {
  recomputeFinancials,
  inferTimeSlotBucket,
  normalizePhoneForWa
} from '../src/modules/bookings/booking.policy.js';

export function getArg(argv, flag) {
  const idx = argv.indexOf(flag);
  return idx !== -1 && idx + 1 < argv.length ? argv[idx + 1] : null;
}

/**
 * Convert an Excel Date object (often 18:29:50Z for midnight IST) or text date to YYYY-MM-DD.
 */
export function parseSheetDate(raw, expectedYear = null) {
  if (!raw && raw !== 0) return { ymd: 'TBD', yearCorrectedFrom: null };

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    // Add 12 hours to cancel Excel epoch / IST midnight offset (18:29:50Z -> next day 06:29Z)
    const shifted = new Date(raw.getTime() + 12 * 3600 * 1000);
    let y = shifted.getUTCFullYear();
    const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
    const d = String(shifted.getUTCDate()).padStart(2, '0');
    let yearCorrectedFrom = null;
    if (expectedYear && y < expectedYear && y >= expectedYear - 2) {
      yearCorrectedFrom = y;
      y = expectedYear;
    }
    return { ymd: `${y}-${m}-${d}`, yearCorrectedFrom };
  }

  const str = String(raw).trim();
  if (!str) return { ymd: 'TBD', yearCorrectedFrom: null };

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    let y = Number(str.slice(0, 4));
    let yearCorrectedFrom = null;
    if (expectedYear && y < expectedYear && y >= expectedYear - 2) {
      yearCorrectedFrom = y;
      y = expectedYear;
    }
    return { ymd: `${y}${str.slice(4)}`, yearCorrectedFrom };
  }

  const dmy = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/.exec(str);
  if (dmy) {
    let y = dmy[3].length === 2 ? Number(`20${dmy[3]}`) : Number(dmy[3]);
    let yearCorrectedFrom = null;
    if (expectedYear && y < expectedYear && y >= expectedYear - 2) {
      yearCorrectedFrom = y;
      y = expectedYear;
    }
    return {
      ymd: `${y}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`,
      yearCorrectedFrom
    };
  }

  return { ymd: 'TBD', yearCorrectedFrom: null, rawUnparsed: str };
}

function parseMoneyField(raw, { scaleShorthand = false } = {}) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { amount: 0, anomaly: null };
  }
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    if (raw > 0 && raw < 1000) {
      return {
        amount: scaleShorthand ? Math.round(raw * 1000) : 0,
        anomaly: `Shorthand number "${raw}" (${scaleShorthand ? `scaled to ${raw * 1000}` : 'left 0 pending verification'})`
      };
    }
    return { amount: Math.max(0, Math.round(raw)), anomaly: null };
  }
  const str = String(raw).trim();
  const digits = str.replace(/[,₹\s]/g, '');
  if (/^\d+(\.\d+)?$/.test(digits)) {
    const n = Number(digits);
    if (n > 0 && n < 1000) {
      return {
        amount: scaleShorthand ? Math.round(n * 1000) : 0,
        anomaly: `Shorthand string "${str}" (${scaleShorthand ? `scaled to ${n * 1000}` : 'left 0 pending verification'})`
      };
    }
    return { amount: Math.round(n), anomaly: null };
  }
  return { amount: 0, anomaly: `Non-numeric value "${str}"` };
}

function mapPostStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (!s || s.includes('not ready') || s.includes('pending')) return 'NOT_READY';
  if (s.includes('sent') || s.includes('delivered')) return 'SENT';
  if (s.includes('ready') || s.includes('done')) return 'READY';
  if (s.includes('progress')) return 'IN_PROGRESS';
  return 'NOT_READY';
}

function mapInviteStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (!s || s.includes('not required') || s === 'na') return 'NOT_REQUIRED';
  if (s.includes('sent') || s.includes('delivered')) return 'SENT';
  if (s.includes('ready') || s.includes('done')) return 'READY';
  if (s.includes('shooting')) return 'SHOOTING';
  return 'PENDING_SHOOT';
}

function cleanRow(arr) {
  return Array.isArray(arr) ? arr.map(v => (v === undefined || v === null ? '' : v)) : [];
}

function cleanText(v) {
  return String(v ?? '').trim();
}

export async function buildSheetMigrationPlan({ file2026, file2027, scaleShorthand = false }) {
  const records = [];
  const anomalies = [];
  const summary = {
    upcoming2026: 0,
    programs2027: 0,
    inquiries: 0,
    failLeads: 0,
    yearTyposFixed: 0,
    phoneWarnings: 0,
    moneyAnomalies: 0
  };

  if (file2026 && fs.existsSync(file2026)) {
    const wb26 = await loadWorkbookSheetMap(file2026);

    // 1. November Clean & December Clean
    for (const tabName of ['November Clean', 'December Clean']) {
      const rows = wb26.map.get(tabName);
      if (!rows || rows.length === 0) continue;
      const headers = cleanRow(rows[0]).map(h => cleanText(h).toUpperCase());

      for (let i = 1; i < rows.length; i++) {
        const row = cleanRow(rows[i]);
        const get = col => {
          const idx = headers.indexOf(col);
          return idx === -1 ? '' : row[idx];
        };

        const city = cleanText(get('CITY'));
        const programType = cleanText(get('PROGRAM NAME'));
        const contactPerson = cleanText(get('CONTACT PERSON'));
        if (!city && !programType && !contactPerson) continue;

        const { ymd, yearCorrectedFrom } = parseSheetDate(get('PROGRAM DATE'), 2026);
        const timeText = cleanText(get('PROGRAM TIME'));
        const rawPhone = cleanText(get('CONTACT NUMBER'));
        const waPhone = normalizePhoneForWa(rawPhone);
        const rateParsed = parseMoneyField(get('PROGRAM RATE'), { scaleShorthand });
        const advParsed = parseMoneyField(get('ADVANCE PAYMENT'), { scaleShorthand });

        const notes = [];
        if (rateParsed.anomaly) {
          summary.moneyAnomalies += 1;
          anomalies.push({ tab: tabName, row: i + 1, issue: `Rate: ${rateParsed.anomaly}` });
          notes.push(`[Sheet Rate: ${rateParsed.anomaly}]`);
        }
        if (advParsed.anomaly) {
          summary.moneyAnomalies += 1;
          anomalies.push({ tab: tabName, row: i + 1, issue: `Advance: ${advParsed.anomaly}` });
          notes.push(`[Sheet Advance: ${advParsed.anomaly}]`);
        }
        if (rawPhone && waPhone.length < 10) {
          summary.phoneWarnings += 1;
          anomalies.push({ tab: tabName, row: i + 1, issue: `Invalid/short phone "${rawPhone}"` });
        }
        if (yearCorrectedFrom) {
          summary.yearTyposFixed += 1;
        }

        const advStatus = cleanText(get('ADVANCE STATUS')).toLowerCase();
        const payments = advParsed.amount > 0
          ? [{
              installmentType: 'ADVANCE',
              amount: advParsed.amount,
              receivedDate: ymd !== 'TBD' ? ymd : '2026-11-01',
              mode: 'BANK',
              bankLabel: 'Imported From Sheet',
              notes: `Migrated from "${tabName}" row ${i + 1}`,
              recordedBy: 'sheet-migration'
            }]
          : [];

        const status = payments.length > 0 || advStatus.includes('received') || advStatus.includes('partial')
          ? 'CONFIRMED'
          : 'TENTATIVE';

        const isTimeFinal = Boolean(timeText);
        const pdfText = cleanText(get('SOUND & LED PDF')).toLowerCase();
        const riderSent = pdfText === 'sent' || pdfText === 'yes' || pdfText === 'done';

        records.push({
          importKey: `2026:${tabName}:row:${i + 1}`,
          status,
          inquirySource: `SHEET_${tabName.replace(/\s+/g, '_').toUpperCase()}`,
          eventDate: ymd,
          isDateFinal: ymd !== 'TBD',
          timeDisplay: timeText || 'Time TBA',
          isTimeFinal,
          timeSlotBucket: inferTimeSlotBucket('', timeText, isTimeFinal),
          programType: programType || 'Other / To Confirm',
          programTitle: '',
          city,
          state: 'Gujarat',
          stateCode: '24',
          organizerName: contactPerson,
          contactPerson,
          contactPhone: rawPhone,
          agreedRate: rateParsed.amount,
          transportationMode: 'EXTRA_ACTUAL',
          hotelScope: 'ORGANIZER_SCOPE',
          payments,
          ops: {
            postStatus: mapPostStatus(get('POST STATUS')),
            invitationVideoStatus: mapInviteStatus(get('INVITATION VIDEO STATUS')),
            soundRiderSent: riderSent,
            ledRiderSent: riderSent,
            shooterName: cleanText(get('SHOOTER NAME'))
          },
          notes: notes.join(' ')
        });
        summary.upcoming2026 += 1;
      }
    }

    // 2. INQUIRY & fail lead tabs
    for (const [tabName, targetStatus] of [['INQUIRY', 'INQUIRY'], ['fail lead', 'LOST_CANCELLED']]) {
      const rows = wb26.map.get(tabName);
      if (!rows || rows.length === 0) continue;
      const headers = cleanRow(rows[0]).map(h => cleanText(h).toUpperCase());
      const nameIdx = headers.indexOf('NAME');
      const cityIdx = headers.indexOf('CITY');
      const phoneIdx = headers.indexOf('NUMBER');
      const progIdx = headers.indexOf('PROGRAM');
      const dateColIdx = headers.findIndex(h => h === 'DATE' || h === 'PROGRAM DATE');

      for (let i = 1; i < rows.length; i++) {
        const row = cleanRow(rows[i]);
        const name = cleanText(row[nameIdx]);
        const phone = cleanText(row[phoneIdx]);
        const city = cleanText(row[cityIdx]);
        if (!name && !phone && !city) continue;

        const { ymd } = parseSheetDate(dateColIdx >= 0 ? row[dateColIdx] : '');
        const followUps = [];
        for (const colNum of [1, 2, 3]) {
          const fuIdx = headers.indexOf(`FOLLOW UP ${colNum}`);
          if (fuIdx !== -1 && cleanText(row[fuIdx])) {
            const fuDateRaw = row[fuIdx + 1];
            const { ymd: fuDate } = parseSheetDate(fuDateRaw);
            followUps.push({
              date: fuDate !== 'TBD' ? fuDate : '2026-01-01',
              note: cleanText(row[fuIdx]),
              createdBy: 'sheet-migration'
            });
          }
        }

        records.push({
          importKey: `2026:${tabName}:row:${i + 1}`,
          status: targetStatus,
          lostReason: targetStatus === 'LOST_CANCELLED' ? (followUps[0]?.note || 'Imported from fail lead sheet') : '',
          inquirySource: `SHEET_${tabName.replace(/\s+/g, '_').toUpperCase()}`,
          eventDate: ymd,
          isDateFinal: ymd !== 'TBD',
          timeDisplay: 'Time TBA',
          isTimeFinal: false,
          timeSlotBucket: 'TBA',
          programType: cleanText(row[progIdx]) || 'Other / To Confirm',
          city,
          organizerName: name,
          contactPerson: name,
          contactPhone: phone,
          followUps,
          agreedRate: 0,
          payments: [],
          ops: { postStatus: 'NOT_READY', invitationVideoStatus: 'NOT_REQUIRED' }
        });
        if (targetStatus === 'INQUIRY') summary.inquiries += 1;
        else summary.failLeads += 1;
      }
    }
  }

  // 3. 2027 Workbook
  if (file2027 && fs.existsSync(file2027)) {
    const wb27 = await loadWorkbookSheetMap(file2027);
    for (const tabName of wb27.names) {
      const rows = wb27.map.get(tabName);
      if (!rows || rows.length === 0) continue;
      const headers = cleanRow(rows[0]).map(h => cleanText(h).toUpperCase());

      for (let i = 1; i < rows.length; i++) {
        const row = cleanRow(rows[i]);
        const get = col => {
          const idx = headers.indexOf(col);
          return idx === -1 ? '' : row[idx];
        };

        const city = cleanText(get('CITY'));
        const contactPerson = cleanText(get('CONTACT PERSON'));
        const phone = cleanText(get('NUMBER'));
        if (!city && !contactPerson && !phone) continue;

        const { ymd, yearCorrectedFrom } = parseSheetDate(get('PROGRAM DATE'), 2027);
        const timeText = cleanText(get('TIME'));
        const rateParsed = parseMoneyField(get('PROGRAM RATE'), { scaleShorthand });
        const advParsed = parseMoneyField(get('ADVANCE'), { scaleShorthand });

        const notes = [];
        if (yearCorrectedFrom) {
          summary.yearTyposFixed += 1;
          anomalies.push({
            tab: `2027:${tabName}`,
            row: i + 1,
            issue: `Corrected year typo ${yearCorrectedFrom} -> 2027 (${ymd})`
          });
          notes.push(`[Year typo ${yearCorrectedFrom} corrected to 2027]`);
        }
        if (rateParsed.anomaly) {
          summary.moneyAnomalies += 1;
          anomalies.push({ tab: `2027:${tabName}`, row: i + 1, issue: `Rate: ${rateParsed.anomaly}` });
          notes.push(`[Sheet Rate: ${rateParsed.anomaly}]`);
        }
        if (advParsed.anomaly) {
          summary.moneyAnomalies += 1;
          anomalies.push({ tab: `2027:${tabName}`, row: i + 1, issue: `Advance: ${advParsed.anomaly}` });
          notes.push(`[Sheet Advance: ${advParsed.anomaly}]`);
        }

        const payments = advParsed.amount > 0
          ? [{
              installmentType: 'ADVANCE',
              amount: advParsed.amount,
              receivedDate: ymd !== 'TBD' ? ymd : '2027-01-01',
              mode: 'BANK',
              bankLabel: 'Imported From 2027 Sheet',
              notes: `Migrated from 2027 "${tabName}" row ${i + 1}`,
              recordedBy: 'sheet-migration'
            }]
          : [];

        const isTimeFinal = Boolean(timeText);
        const soundCell = cleanText(get('SOUND MASSAGE WITH CALL')).toLowerCase();

        records.push({
          importKey: `2027:${tabName}:row:${i + 1}`,
          status: payments.length > 0 ? 'CONFIRMED' : 'TENTATIVE',
          inquirySource: `SHEET_2027_${tabName.trim().toUpperCase()}`,
          eventDate: ymd,
          isDateFinal: ymd !== 'TBD',
          timeDisplay: timeText || 'Time TBA',
          isTimeFinal,
          timeSlotBucket: inferTimeSlotBucket('', timeText, isTimeFinal),
          programType: 'Parivarotsav',
          city,
          state: 'Gujarat',
          stateCode: '24',
          organizerName: contactPerson,
          contactPerson,
          contactPhone: phone,
          agreedRate: rateParsed.amount,
          transportationMode: 'EXTRA_ACTUAL',
          hotelScope: 'ORGANIZER_SCOPE',
          payments,
          ops: {
            postStatus: mapPostStatus(get('POST')),
            invitationVideoStatus: mapInviteStatus(get('INVITATION REELS SHOOT')),
            soundRiderSent: soundCell.includes('sent') || soundCell.includes('done'),
            ledRiderSent: false,
            shooterName: cleanText(get('MEDIA SHOOTING CONTACT PERSON'))
          },
          notes: notes.join(' ')
        });
        summary.programs2027 += 1;
      }
    }
  }

  return { records, anomalies, summary };
}

async function runCli() {
  const argv = process.argv.slice(2);
  const execute = argv.includes('--execute');
  const scaleShorthand = argv.includes('--scale-shorthand');
  const file2026 = getArg(argv, '--file2026');
  const file2027 = getArg(argv, '--file2027');

  if (!file2026 && !file2027) {
    throw new Error('Provide --file2026 and/or --file2027 paths.');
  }

  const plan = await buildSheetMigrationPlan({ file2026, file2027, scaleShorthand });
  console.log('[Sheet Migration Summary]', JSON.stringify(plan.summary, null, 2));
  console.log(`[Anomalies Detected]: ${plan.anomalies.length}`);
  if (plan.anomalies.length > 0) {
    console.log(plan.anomalies.slice(0, 25));
  }

  if (!execute) {
    console.log('[DRY-RUN COMPLETE] Zero database writes performed. Re-run with --execute to upsert into MongoDB.');
    return;
  }

  const [{ connectMvDatabase, disconnectMvDatabase }, { MvBooking }, { nextSequence }] = await Promise.all([
    import('../src/config/db.js'),
    import('../src/models/MvBooking.js'),
    import('../src/models/MvCounter.js')
  ]);

  await connectMvDatabase();
  let inserted = 0;
  let updated = 0;

  for (const item of plan.records) {
    const existing = await MvBooking.findOne({ importKey: item.importKey });
    const financials = recomputeFinancials(item);

    if (existing) {
      await MvBooking.updateOne(
        { _id: existing._id },
        {
          $set: {
            ...item,
            ...financials
          }
        }
      );
      updated += 1;
    } else {
      const yy = /^\d{4}/.test(item.eventDate) ? item.eventDate.slice(2, 4) : '26';
      const seq = await nextSequence(`booking:${yy}`);
      const bookingCode = `MV-${yy}-${String(seq).padStart(4, '0')}`;
      await MvBooking.create({
        bookingCode,
        ...item,
        ...financials
      });
      inserted += 1;
    }
  }

  console.log(`[EXECUTE COMPLETE] Inserted: ${inserted}, Updated (idempotent): ${updated}`);
  await disconnectMvDatabase();
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  runCli().catch(err => {
    console.error('[Migration Error]:', err.message);
    process.exit(1);
  });
}
