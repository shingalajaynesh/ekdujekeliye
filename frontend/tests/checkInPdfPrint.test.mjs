import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const ROOT = path.resolve(import.meta.dirname, '..');

function loadTsModule(relPath, mocks = {}) {
  const absPath = path.join(ROOT, relPath);
  const source = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true
    }
  });
  const mod = { exports: {} };
  const localRequire = (specifier) => {
    if (specifier.endsWith('/dateFormat') || specifier.endsWith('dateFormat')) {
      return mocks.dateFormat || loadTsModule('src/utils/dateFormat.ts');
    }
    if (mocks[specifier]) return mocks[specifier];
    return require(specifier);
  };
  const fn = new vm.Script(`(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`, {
    filename: absPath
  }).runInThisContext();
  fn(mod.exports, localRequire, mod, absPath, path.dirname(absPath));
  return mod.exports;
}

const { buildCheckInPdfPlan, buildCheckInPdfHtml, CHECK_IN_PAGE_SIZE } = loadTsModule(
  'src/features/admin/reports/batch-export/services/checkInPdfPrint.ts'
);

const fiveCategoryProgram = {
  id: 'prog-five-zones',
  name: 'Ek Duje Ke Liye Five Zones',
  date: '2026-12-20',
  venue: 'Main Auditorium, Surat',
  zones: [
    { id: 'z1', name: 'Category 1', price: 4999, capacity: 200 },
    { id: 'z2', name: 'Category 2', price: 3499, capacity: 200 },
    { id: 'z3', name: 'Category 3', price: 2999, capacity: 200 },
    { id: 'z4', name: 'Category 4', price: 1500, capacity: 200 },
    { id: 'z5', name: 'Category 5', price: 999, capacity: 200 }
  ]
};

test('groups five configured categories in exact order and puts IP registrations last', () => {
  const records = [
    ...Array.from({ length: 53 }, (_, i) => ({
      inquiryId: `ED-C1-${i + 1}`,
      zoneId: 'z1',
      zoneName: 'Category 1',
      husbandName: `Husband ${i + 1}`,
      wifeName: `Wife ${i + 1}`,
      surname: 'Patel',
      phoneNumber: '9000000001'
    })),
    {
      inquiryId: 'ED-IP-02',
      zoneId: 'z1',
      zoneName: 'Category 1',
      isVip: true,
      husbandName: 'Guest Two',
      wifeName: 'Partner Two',
      surname: 'Shah',
      phoneNumber: '9000000002'
    },
    { inquiryId: 'ED-C5-01', zoneId: 'z5', zoneName: 'Category 5', husbandName: 'H5', wifeName: 'W5', surname: 'S5', phoneNumber: '9000000005' },
    { inquiryId: 'ED-C3-01', zoneId: 'z3', zoneName: 'Category 3 (Localized)', husbandName: 'H3', wifeName: 'W3', surname: 'S3', phoneNumber: '9000000003' },
    { inquiryId: 'ED-C2-01', zoneId: 'z2', zoneName: 'Category 2', husbandName: 'H2', wifeName: 'W2', surname: 'S2', phoneNumber: '9000000002' },
    { inquiryId: 'ED-C4-01', zoneId: 'z4', zoneName: 'Category 4', husbandName: 'H4', wifeName: 'W4', surname: 'S4', phoneNumber: '9000000004' },
    {
      inquiryId: 'ED-IP-01',
      zoneId: 'z2',
      zoneName: 'Category 2',
      isVip: true,
      husbandName: 'Guest One',
      wifeName: 'Partner One',
      surname: 'Desai',
      phoneNumber: '9000000001'
    }
  ];

  const plan = buildCheckInPdfPlan(records, [fiveCategoryProgram], 'prog-five-zones');
  assert.equal(CHECK_IN_PAGE_SIZE, 50);
  assert.equal(plan.hasIp, true);
  assert.deepEqual(
    plan.sections.map((s) => s.label),
    ['Category 1', 'Category 2', 'Category 3', 'Category 4', 'Category 5', 'IP Registrations']
  );
  assert.deepEqual(plan.sections[0].pages.map((p) => p.length), [50, 3]);
  assert.deepEqual(plan.sections[5].pages[0].map((r) => r.inquiryId), ['ED-IP-01', 'ED-IP-02']);
  assert.equal(plan.totalPages, 7);
});

test('omits IP section cleanly when event has categories without any IP registrations', () => {
  const records = [
    { inquiryId: 'ED-C2-01', zoneId: 'z2', zoneName: 'Category 2', husbandName: 'H2', wifeName: 'W2', surname: 'S', phoneNumber: '9000000002' },
    { inquiryId: 'ED-C1-01', zoneId: 'z1', zoneName: 'Category 1', husbandName: 'H1', wifeName: 'W1', surname: 'S', phoneNumber: '9000000001' }
  ];

  const plan = buildCheckInPdfPlan(records, [fiveCategoryProgram], 'prog-five-zones');
  assert.equal(plan.hasIp, false);
  assert.deepEqual(plan.sections.map((s) => s.label), ['Category 1', 'Category 2']);
  assert.equal(plan.totalPages, 2);

  const { html } = buildCheckInPdfHtml({ list: records, programs: [fiveCategoryProgram], exportProgramId: 'prog-five-zones', autoPrintToolbar: false });
  assert.equal(html.includes('IP REGISTRATIONS'), false);
  assert.ok(html.includes('height: 284mm;'));
  assert.ok(html.includes('height: 5.22mm;'));
  assert.ok(html.includes('20-12-2026'));
});
