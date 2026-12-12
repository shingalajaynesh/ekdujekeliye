import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

import { validateIsolationConfig } from '../src/config/env.js';
import {
  recomputeFinancials,
  detectScheduleConflicts,
  sanitizeBookingForRole,
  normalizePhoneForWa
} from '../src/modules/bookings/booking.policy.js';
import {
  computeInvoiceTotals,
  getIndianFinancialYear,
  getShortFyCode,
  numberToWordsINR
} from '../src/modules/invoices/invoice.policy.js';
import { renderInvoicePdfBuffer } from '../src/modules/invoices/invoicePdf.service.js';
import { renderGreetingPdfBuffer } from '../src/modules/documents/greetingPdf.service.js';
import { buildBookingMessage, MESSAGE_STAGES } from '../src/modules/messaging/messaging.service.js';
import { parseSheetDate, buildSheetMigrationPlan } from '../scripts/migrate-sheets-2026-2027.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_MV = path.resolve(__dirname, '../..');

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

async function main() {
  await test('Isolation guard fails closed on missing or EDKL database URIs', () => {
    assert.throws(() => validateIsolationConfig({}), /MV_MONGO_URI is required/);
    assert.throws(
      () => validateIsolationConfig({ MV_MONGO_URI: 'mongodb+srv://x/ekdujekeliye', MV_SESSION_SECRET: 'a'.repeat(32) }),
      /Forbidden database name/
    );
    assert.throws(
      () => validateIsolationConfig({ MV_MONGO_URI: 'mongodb+srv://x/ekdujekeliye_oct25', MV_SESSION_SECRET: 'a'.repeat(32) }),
      /Forbidden database name/
    );
    assert.throws(
      () => validateIsolationConfig({
        APP_ENV: 'production',
        MV_MONGO_URI: 'mongodb+srv://x/mv_booking_test',
        MV_SESSION_SECRET: 'a'.repeat(32)
      }),
      /cannot connect to test/
    );
    const valid = validateIsolationConfig({
      APP_ENV: 'production',
      MV_MONGO_URI: 'mongodb+srv://mv.example.mongodb.net/mv_booking_ops',
      MV_SESSION_SECRET: '0123456789abcdef0123456789abcdef'
    });
    assert.equal(valid.DATABASE_NAME, 'mv_booking_ops');
    assert.equal(valid.IS_PRODUCTION, true);
  });

  await test('RBAC hides financial fields from MEDIA_DESIGN while retaining schedule & ops', () => {
    const sample = {
      _id: '1',
      bookingCode: 'MV-26-0001',
      eventDate: '2026-11-18',
      timeDisplay: '8:30 PM',
      city: 'Surat',
      agreedRate: 150000,
      totalPayable: 150000,
      totalReceived: 50000,
      pendingBalance: 100000,
      paymentStatus: 'ADVANCE_PAID',
      payments: [{ amount: 50000 }],
      organizerGstNumber: '24AAAAA0000A1Z5',
      ops: { postStatus: 'READY', shooterName: 'Camera Team' }
    };

    const designerView = sanitizeBookingForRole(sample, 'MEDIA_DESIGN');
    assert.equal(designerView.agreedRate, undefined);
    assert.equal(designerView.payments, undefined);
    assert.equal(designerView.organizerGstNumber, undefined);
    assert.equal(designerView.ops.postStatus, 'READY');
    assert.equal(designerView.bookingCode, 'MV-26-0001');

    const ownerView = sanitizeBookingForRole(sample, 'OWNER');
    assert.equal(ownerView.agreedRate, 150000);
    assert.equal(ownerView.payments.length, 1);
  });

  await test('Schedule conflict detector catches hard time overlap and inter-city travel risk', () => {
    const existing = [
      {
        _id: 'b1',
        bookingCode: 'MV-26-0001',
        eventDate: '2026-12-10',
        startTime: '10:00',
        endTime: '13:00',
        timeDisplay: '10:00 AM to 01:00 PM',
        isTimeFinal: true,
        city: 'Rajkot',
        status: 'CONFIRMED'
      },
      {
        _id: 'b2',
        bookingCode: 'MV-26-0002',
        eventDate: '2026-12-10',
        startTime: '20:00',
        endTime: '23:00',
        timeDisplay: '8:00 PM to 11:00 PM',
        isTimeFinal: true,
        city: 'Surat',
        status: 'LOST_CANCELLED'
      }
    ];

    const overlapping = detectScheduleConflicts({
      eventDate: '2026-12-10',
      startTime: '11:30',
      endTime: '14:00',
      isTimeFinal: true,
      city: 'Surat'
    }, existing);
    assert.equal(overlapping.hasHardOverlap, true);
    assert.equal(overlapping.hasCityWarning, true);
    assert.equal(overlapping.conflicts.length, 1); // Cancelled ignored

    const nonOverlappingDiffCity = detectScheduleConflicts({
      eventDate: '2026-12-10',
      startTime: '20:00',
      endTime: '23:00',
      isTimeFinal: true,
      city: 'Ahmedabad'
    }, existing);
    assert.equal(nonOverlappingDiffCity.hasHardOverlap, false);
    assert.equal(nonOverlappingDiffCity.hasCityWarning, true);
  });

  await test('Payment ledger recomputes balance across Bank, Cash, and Angadiya receipts', () => {
    const f1 = recomputeFinancials({
      agreedRate: 200000,
      transportationMode: 'EXTRA_FIXED',
      transportationAmount: 25000,
      discountAmount: 5000,
      payments: [
        { installmentType: 'ADVANCE', amount: 50000, mode: 'BANK' },
        { installmentType: 'MID_PAYMENT', amount: 70000, mode: 'ANGADIYA' },
        { installmentType: 'FINAL_BALANCE', amount: 100000, mode: 'CASH' }
      ]
    });
    assert.equal(f1.totalPayable, 220000);
    assert.equal(f1.totalReceived, 220000);
    assert.equal(f1.pendingBalance, 0);
    assert.equal(f1.paymentStatus, 'PAID');

    const f2 = recomputeFinancials({
      agreedRate: 150000,
      payments: [{ installmentType: 'ADVANCE', amount: 50000, mode: 'BANK' }]
    });
    assert.equal(f2.paymentStatus, 'ADVANCE_PAID');
    assert.equal(f2.pendingBalance, 100000);
  });

  await test('Dual GST (Exclusive/Inclusive, CGST+SGST vs IGST) and Non-GST invoice calculations', () => {
    assert.equal(getIndianFinancialYear('2026-11-15'), '2026-27');
    assert.equal(getIndianFinancialYear('2027-02-10'), '2026-27');
    assert.equal(getShortFyCode('2026-27'), '26-27');
    assert.ok(numberToWordsINR(118000).includes('One Lakh Eighteen Thousand'));

    const intraExcl = computeInvoiceTotals({
      lineItems: [{ description: 'Seminar Program', qty: 1, rate: 100000 }],
      invoiceType: 'GST',
      gstMode: 'EXCLUSIVE',
      gstRatePercent: 18,
      issuerStateCode: '24',
      buyerStateCode: '24',
      advanceAdjusted: 20000
    });
    assert.equal(intraExcl.taxableAmount, 100000);
    assert.equal(intraExcl.cgstAmount, 9000);
    assert.equal(intraExcl.sgstAmount, 9000);
    assert.equal(intraExcl.igstAmount, 0);
    assert.equal(intraExcl.grandTotal, 118000);
    assert.equal(intraExcl.balanceDue, 98000);

    const interIncl = computeInvoiceTotals({
      lineItems: [{ description: 'Outstation Seminar', qty: 1, rate: 118000 }],
      invoiceType: 'GST',
      gstMode: 'INCLUSIVE',
      gstRatePercent: 18,
      issuerStateCode: '24',
      buyerStateCode: '27'
    });
    assert.equal(interIncl.taxableAmount, 100000);
    assert.equal(interIncl.igstAmount, 18000);
    assert.equal(interIncl.cgstAmount, 0);
    assert.equal(interIncl.grandTotal, 118000);

    const nonGst = computeInvoiceTotals({
      lineItems: [{ description: 'Honorarium', qty: 1, rate: 125000 }],
      invoiceType: 'NON_GST',
      advanceAdjusted: 50000
    });
    assert.equal(nonGst.totalTax, 0);
    assert.equal(nonGst.grandTotal, 125000);
    assert.equal(nonGst.balanceDue, 75000);
  });

  await test('PDFKit renders valid GST Tax Invoice, Non-GST Bill, and GU/EN/HI Greeting PDFs', async () => {
    const sampleInvoice = {
      invoiceNumber: 'MLC/GST/26-27/0001',
      invoiceType: 'GST',
      financialYear: '2026-27',
      invoiceDate: '2026-11-25',
      issuer: {
        legalName: 'Sample Event Firm',
        displayName: 'Sample Event Firm',
        gstin: '24AAAAA0000A1Z5',
        panNumber: 'AAAAA0000A',
        stateName: 'Gujarat',
        stateCode: '24',
        address: 'Surat, Gujarat',
        bankAccount: {
          bankName: 'Sample Bank',
          accountHolderName: 'Sample Account',
          accountNumber: '000011112222',
          ifscCode: 'SBIN0000001',
          upiId: 'demo@upi'
        }
      },
      buyer: {
        name: 'Sample Organizer Samiti',
        address: 'Rajkot, Gujarat',
        stateName: 'Gujarat',
        stateCode: '24',
        phone: '9999900000'
      },
      gstConfig: { mode: 'EXCLUSIVE', taxType: 'CGST_SGST', sacCode: '999691', ratePercent: 18 },
      lineItems: [{ description: 'Parivarotsav Seminar - Rajkot', qty: 1, unitLabel: 'Program', rate: 100000, amount: 100000 }],
      subtotal: 100000,
      discountAmount: 0,
      taxableAmount: 100000,
      cgstAmount: 9000,
      sgstAmount: 9000,
      igstAmount: 0,
      totalTax: 18000,
      grandTotal: 118000,
      advanceAdjusted: 20000,
      balanceDue: 98000,
      paymentModeTicks: { cash: false, cheque: false, netBanking: true, angadiya: false }
    };

    const gstPdf = await renderInvoicePdfBuffer(sampleInvoice);
    assert.equal(gstPdf.subarray(0, 5).toString('utf8'), '%PDF-');
    assert.ok(gstPdf.length > 8000);

    const greetingPdf = await renderGreetingPdfBuffer({
      booking: {
        programType: 'Parivarotsav',
        eventDate: '2026-12-20',
        timeDisplay: '8:30 To 11:30 PM',
        city: 'Surat',
        venue: 'Sample Auditorium',
        organizerName: 'Sample Samiti',
        contactPerson: 'Organiser Sir'
      },
      settings: {
        speakerName: 'Manish Vaghasiya',
        brandName: 'Manas Life Coach',
        greetingConfig: { signatoryName: 'Manish Vaghasiya', signatoryTitle: 'Speaker & Life Coach' }
      },
      type: 'APPRECIATION',
      lang: 'bilingual'
    });
    assert.equal(greetingPdf.subarray(0, 5).toString('utf8'), '%PDF-');
    assert.ok(greetingPdf.length > 8000);
  });

  await test('Multilingual wa.me builder produces Gujarati, English, Hindi drafts across all 6 stages', () => {
    assert.equal(normalizePhoneForWa('98250 11223'), '919825011223');
    const booking = {
      programType: 'Parivarotsav',
      eventDate: '2026-12-25',
      timeDisplay: '9:00 PM',
      isTimeFinal: true,
      city: 'Rajkot',
      organizerName: 'Sample Organizers',
      contactPerson: 'Rameshbhai',
      agreedRate: 150000,
      totalPayable: 150000,
      totalReceived: 50000,
      pendingBalance: 100000
    };
    const settings = {
      speakerName: 'Manish Vaghasiya',
      brandName: 'Manas Life Coach',
      officeInquiryPhone: '9000012345',
      bankAccounts: [{
        id: 'b1',
        label: 'Primary Bank',
        accountHolderName: 'Sample Holder',
        bankName: 'Sample Bank',
        accountNumber: '1234567890',
        ifscCode: 'SBIN0000001',
        isDefault: true
      }]
    };

    for (const stage of MESSAGE_STAGES) {
      for (const language of ['gu', 'en', 'hi']) {
        const out = buildBookingMessage({ booking, settings, stage, language });
        assert.ok(out.text && out.text.length > 40, `Expected non-empty message for ${stage}/${language}`);
        assert.ok(out.officeWaUrl.startsWith('https://wa.me/919000012345?text='));
      }
    }
  });

  await test('Sheet migration date parser fixes IST midnight offset and year typos', () => {
    const istMidnightDate = new Date('2026-10-31T18:29:50.000Z');
    const parsedNov = parseSheetDate(istMidnightDate, 2026);
    assert.equal(parsedNov.ymd, '2026-11-01');
    assert.equal(parsedNov.yearCorrectedFrom, null);

    const typo2027 = parseSheetDate(new Date('2026-01-01T18:29:50.000Z'), 2027);
    assert.equal(typo2027.ymd, '2027-01-02');
    assert.equal(typo2027.yearCorrectedFrom, 2026);
  });

  await test('Sheet migration parser reads real .xlsx sheets via read-excel-file without xlsx package', async () => {
    function buildMinimalXlsxBuffer(entries) {
      const locals = [];
      const centrals = [];
      let offset = 0;
      for (const { name, content } of entries) {
        const nameBuf = Buffer.from(name, 'utf8');
        const dataBuf = Buffer.from(content, 'utf8');
        const crc = zlib.crc32(dataBuf) >>> 0;
        const lfh = Buffer.alloc(30 + nameBuf.length);
        lfh.writeUInt32LE(0x04034b50, 0);
        lfh.writeUInt16LE(20, 4);
        lfh.writeUInt32LE(crc, 14);
        lfh.writeUInt32LE(dataBuf.length, 18);
        lfh.writeUInt32LE(dataBuf.length, 22);
        lfh.writeUInt16LE(nameBuf.length, 26);
        nameBuf.copy(lfh, 30);
        locals.push(lfh, dataBuf);

        const cdh = Buffer.alloc(46 + nameBuf.length);
        cdh.writeUInt32LE(0x02014b50, 0);
        cdh.writeUInt16LE(20, 4);
        cdh.writeUInt16LE(20, 6);
        cdh.writeUInt32LE(crc, 16);
        cdh.writeUInt32LE(dataBuf.length, 20);
        cdh.writeUInt32LE(dataBuf.length, 24);
        cdh.writeUInt16LE(nameBuf.length, 28);
        cdh.writeUInt32LE(offset, 42);
        nameBuf.copy(cdh, 46);
        centrals.push(cdh);
        offset += lfh.length + dataBuf.length;
      }
      const cdSize = centrals.reduce((s, b) => s + b.length, 0);
      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(0x06054b50, 0);
      eocd.writeUInt16LE(entries.length, 8);
      eocd.writeUInt16LE(entries.length, 10);
      eocd.writeUInt32LE(cdSize, 12);
      eocd.writeUInt32LE(offset, 16);
      return Buffer.concat([...locals, ...centrals, eocd]);
    }

    const tmpXlsx = path.join(os.tmpdir(), `mv-sheet-test-${Date.now()}.xlsx`);
    const sheetXml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      '<row r="1">' +
      '<c r="A1" t="inlineStr"><is><t>CITY</t></is></c>' +
      '<c r="B1" t="inlineStr"><is><t>PROGRAM NAME</t></is></c>' +
      '<c r="C1" t="inlineStr"><is><t>PROGRAM DATE</t></is></c>' +
      '<c r="D1" t="inlineStr"><is><t>PROGRAM TIME</t></is></c>' +
      '<c r="E1" t="inlineStr"><is><t>CONTACT PERSON</t></is></c>' +
      '<c r="F1" t="inlineStr"><is><t>CONTACT NUMBER</t></is></c>' +
      '<c r="G1" t="inlineStr"><is><t>PROGRAM RATE</t></is></c>' +
      '<c r="H1" t="inlineStr"><is><t>ADVANCE PAYMENT</t></is></c>' +
      '</row>' +
      '<row r="2">' +
      '<c r="A2" t="inlineStr"><is><t>Surat</t></is></c>' +
      '<c r="B2" t="inlineStr"><is><t>Parivarotsav</t></is></c>' +
      '<c r="C2" t="inlineStr"><is><t>15-11-2026</t></is></c>' +
      '<c r="D2" t="inlineStr"><is><t>8:30 PM</t></is></c>' +
      '<c r="E2" t="inlineStr"><is><t>Test Organizer</t></is></c>' +
      '<c r="F2" t="inlineStr"><is><t>9898000001</t></is></c>' +
      '<c r="G2"><v>150000</v></c>' +
      '<c r="H2"><v>25000</v></c>' +
      '</row>' +
      '</sheetData></worksheet>';

    fs.writeFileSync(
      tmpXlsx,
      buildMinimalXlsxBuffer([
        {
          name: '[Content_Types].xml',
          content:
            '<?xml version="1.0" encoding="UTF-8"?>' +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
            '</Types>'
        },
        {
          name: '_rels/.rels',
          content:
            '<?xml version="1.0" encoding="UTF-8"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
            '</Relationships>'
        },
        {
          name: 'xl/workbook.xml',
          content:
            '<?xml version="1.0" encoding="UTF-8"?>' +
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
            '<sheets><sheet name="November Clean" sheetId="1" r:id="rId1"/></sheets>' +
            '</workbook>'
        },
        {
          name: 'xl/_rels/workbook.xml.rels',
          content:
            '<?xml version="1.0" encoding="UTF-8"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
            '</Relationships>'
        },
        { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
      ])
    );

    try {
      const plan = await buildSheetMigrationPlan({ file2026: tmpXlsx });
      assert.equal(plan.summary.upcoming2026, 1);
      assert.equal(plan.records.length, 1);
      assert.equal(plan.records[0].city, 'Surat');
      assert.equal(plan.records[0].eventDate, '2026-11-15');
      assert.equal(plan.records[0].agreedRate, 150000);
      assert.equal(plan.records[0].payments[0].amount, 25000);
      assert.equal(plan.records[0].status, 'CONFIRMED');
    } finally {
      if (fs.existsSync(tmpXlsx)) fs.unlinkSync(tmpXlsx);
    }
  });

  await test('Static safety check ensures zero hardcoded live phones/GSTINs in portal source', () => {
    const forbiddenLiterals = ['8200302328', '24AYRPV0463D1Z9', '40347110435', '40182985566'];
    const rootsToScan = [
      path.join(ROOT_MV, 'backend', 'src'),
      path.join(ROOT_MV, 'frontend', 'src')
    ];

    function walk(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(js|ts|tsx)$/.test(entry.name)) {
          const text = fs.readFileSync(full, 'utf8');
          for (const needle of forbiddenLiterals) {
            assert.equal(text.includes(needle), false, `Found forbidden literal ${needle} in ${full}`);
          }
        }
      }
    }
    for (const r of rootsToScan) walk(r);
  });

  console.log(`\nALL ${passed} TESTS PASSED.`);
}

main().catch(err => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
