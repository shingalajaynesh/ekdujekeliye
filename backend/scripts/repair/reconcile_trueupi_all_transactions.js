import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { phonePeService } from '../../src/integrations/phonepe/phonepe.service.js';

// Parse env
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const isExecute = process.argv.includes('--execute');
const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!baseUri) {
  console.error('[FATAL] Neither PROD_MONGO_URI nor MONGO_URI is set.');
  process.exit(1);
}

const { qrPassService } = await import('../../src/modules/passes/qrPass.service.js');

async function reconcileTrueUpiTransactions() {
  console.log('================================================================');
  console.log('  TRUEUPI BANK LEDGER RECONCILIATION & APPROVAL AUDIT');
  console.log(`  MODE: ${isExecute ? '🔴 LIVE MUTATION (--execute)' : '🟢 DRY-RUN (Read-Only Analysis)'}`);
  console.log('================================================================\n');

  console.log('Connecting to database:', baseUri.replace(/:([^:@]+)@/, ':***@'));
  await mongoose.connect(baseUri, { family: 4 });

  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  const priDb = mongoose.connection.useDb('ekdujekeliye');

  // Load Event
  const octEvent = await octDb.collection('program').findOne({
    $or: [
      { id: 'prog-25oct-mega-seminar-2026' },
      { slug: 'couple-seminar-25-october-2026' }
    ]
  }) || await priDb.collection('program').findOne({
    $or: [
      { id: 'prog-25oct-mega-seminar-2026' },
      { slug: 'couple-seminar-25-october-2026' }
    ]
  });
  console.log('Loaded 25 Oct Event:', octEvent?.name || 'Not found in DB');

  console.log('\nFetching live transactions from TrueUPI gateway...');
  const txs = await phonePeService.fetchRecentTransactions({ limit: 100 });
  console.log(`Found ${txs.length} transactions from TrueUPI.\n`);

  // Pre-load all submissions from octDb for fast multi-field matching
  const allOctSubmissions = await octDb.collection('submission').find({ isDeleted: { $ne: true } }).toArray();

  const results = {
    alreadyApproved: [],
    pendingMatchedToApprove: [],
    unmatchedPayments: [],
    testTransfers: []
  };

  for (let i = 0; i < txs.length; i++) {
    const t = txs[i];
    const txId = String(t.transactionId || t.unitId || '').trim();
    const utr = String(t.utr || t.bankReferenceNo || txId).trim();
    const amountRupees = Number(t.amount || 0) / 100;
    const note = String(t.transactionNote || '').trim();
    const customer = t.customerDetails?.userName || t.senderName || 'N/A';
    const txDate = new Date(t.transactionDate || Date.now());

    // Skip ₹1 test transactions
    if (amountRupees <= 5) {
      results.testTransfers.push({ txId, utr, amountRupees, note, customer });
      continue;
    }

    let reg = null;
    let targetDb = 'ekdujekeliye_oct25';

    // 1. Try finding inquiry ID in note
    let inquiryId = null;
    const noteMatch = note.match(/\b((?:EKDL|EDKL|CPL)-[A-Z0-9-]+)\b/i);
    if (noteMatch) {
      inquiryId = noteMatch[1].toUpperCase();
    }

    if (inquiryId) {
      reg = allOctSubmissions.find(s => s.inquiryId === inquiryId);
      if (!reg) {
        reg = await priDb.collection('submission').findOne({ inquiryId, isDeleted: { $ne: true } });
        if (reg) targetDb = 'ekdujekeliye';
      }
    }

    // 2. Search database by UTR or paymentId
    if (!reg && utr) {
      reg = allOctSubmissions.find(s =>
        s.payment?.utr === utr ||
        s.payment?.paymentId === utr ||
        s.payment?.paymentId === txId
      );
      if (!reg) {
        reg = await priDb.collection('submission').findOne({
          $or: [
            { 'payment.utr': utr },
            { 'payment.paymentId': utr },
            { 'payment.paymentId': txId }
          ],
          isDeleted: { $ne: true }
        });
        if (reg) targetDb = 'ekdujekeliye';
      }
    }

    // 3. Match by exact gateway paidAt timestamp (< 10 seconds difference) and matching amount
    if (!reg) {
      const timeMatch = allOctSubmissions.find(s => {
        if (!s.payment?.paidAt) return false;
        const sPaidAt = new Date(s.payment.paidAt).getTime();
        const diffSecs = Math.abs(sPaidAt - txDate.getTime()) / 1000;
        const sAmt = Number(s.payment?.amount || s.zonePrice || 0);
        return diffSecs < 10 && sAmt === amountRupees;
      });
      if (timeMatch) {
        reg = timeMatch;
        targetDb = 'ekdujekeliye_oct25';
      }
    }

    // 4. Match by customer name & amount
    if (!reg) {
      const cleanCust = customer.toLowerCase().replace(/[^a-z0-9]/g, '');
      const candidateRegs = allOctSubmissions.filter(s => {
        const sAmt = Number(s.payment?.amount || s.zonePrice || 0);
        if (sAmt !== amountRupees) return false;

        const hName = (s.husbandName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const wName = (s.wifeName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const sName = (s.surname || '').toLowerCase().replace(/[^a-z0-9]/g, '');

        // Check if attendee name appears in customer string (e.g. 'yash' and 'babariya' in 'babariyayashrameshbhai')
        const hTokens = (s.husbandName || '').toLowerCase().split(/\s+/).filter(tok => tok.length >= 3);
        const wTokens = (s.wifeName || '').toLowerCase().split(/\s+/).filter(tok => tok.length >= 3);

        const hMatches = hTokens.length > 0 && hTokens.every(tok => cleanCust.includes(tok));
        const wMatches = wTokens.length > 0 && wTokens.every(tok => cleanCust.includes(tok));

        return hMatches || wMatches || (sName && cleanCust.includes(sName) && (cleanCust.includes(hName) || cleanCust.includes(wName)));
      });

      if (candidateRegs.length === 1) {
        reg = candidateRegs[0];
        targetDb = 'ekdujekeliye_oct25';
      }
    }

    if (reg) {
      const isApproved = reg.status === 'approved' && reg.payment?.status === 'captured';
      const detail = {
        inquiryId: reg.inquiryId,
        attendeeName: `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || reg.name,
        amountRupees,
        utr,
        txId,
        status: reg.status,
        paymentStatus: reg.payment?.status,
        paidAt: txDate,
        targetDb,
        regDoc: reg
      };

      if (isApproved) {
        results.alreadyApproved.push(detail);
      } else {
        results.pendingMatchedToApprove.push(detail);
      }
    } else {
      results.unmatchedPayments.push({
        txId,
        utr,
        amountRupees,
        note,
        customer,
        date: txDate.toISOString()
      });
    }
  }

  console.log('--- SUMMARY OF AUDIT ---');
  console.log(`✅ Already Approved in DB: ${results.alreadyApproved.length}`);
  console.log(`⏳ PENDING Payments Ready To Approve: ${results.pendingMatchedToApprove.length}`);
  console.log(`❓ Unmatched Payments: ${results.unmatchedPayments.length}`);
  console.log(`🧪 ₹1 Test Transfers: ${results.testTransfers.length}\n`);

  if (results.alreadyApproved.length > 0) {
    console.log('--- ALREADY APPROVED TRANSACTIONS ---');
    for (const r of results.alreadyApproved) {
      console.log(`  ✓ ${r.inquiryId} | ${r.attendeeName} | ₹${r.amountRupees} | UTR: ${r.utr} (Status: ${r.status})`);
      if (isExecute) {
        const db = r.targetDb === 'ekdujekeliye_oct25' ? octDb : priDb;
        // Make sure UTR is recorded on the registration
        if (!r.regDoc.payment?.utr || r.regDoc.payment.utr !== r.utr) {
          await db.collection('submission').updateOne(
            { _id: r.regDoc._id },
            {
              $set: {
                'payment.utr': r.utr,
                'payment.paymentId': r.txId,
                updatedAt: new Date()
              }
            }
          );
        }
        // Ensure payment ledger
        await db.collection('payments').updateOne(
          { paymentId: r.txId },
          {
            $set: {
              paymentId: r.txId,
              orderId: r.txId,
              inquiryId: r.inquiryId,
              eventId: octEvent?.id || 'prog-25oct-mega-seminar-2026',
              amount: r.amountRupees,
              currency: 'INR',
              status: 'captured',
              method: 'upi',
              provider: 'phonepe',
              capturedAt: r.paidAt || new Date()
            }
          },
          { upsert: true }
        );
      }
    }
    console.log('');
  }

  if (results.pendingMatchedToApprove.length > 0) {
    console.log('--- PENDING MATCHED PAYMENTS (ACTION REQUIRED) ---');
    for (const p of results.pendingMatchedToApprove) {
      console.log(`  👉 ${p.inquiryId} | ${p.attendeeName} | ₹${p.amountRupees} | UTR: ${p.utr}`);
      console.log(`     Current Status: ${p.status} (Payment: ${p.paymentStatus || 'none'})`);

      if (isExecute) {
        const db = p.targetDb === 'ekdujekeliye_oct25' ? octDb : priDb;

        // 1. Update registration in MongoDB (collection: submission)
        await db.collection('submission').updateOne(
          { _id: p.regDoc._id },
          {
            $set: {
              status: 'approved',
              'payment.status': 'captured',
              'payment.provider': 'phonepe',
              'payment.utr': p.utr,
              'payment.paymentId': p.txId,
              'payment.amount': p.amountRupees,
              'payment.currency': 'INR',
              'payment.paidAt': p.paidAt,
              updatedAt: new Date()
            }
          }
        );

        // 2. Add or update payment ledger (collection: payments)
        await db.collection('payments').updateOne(
          { paymentId: p.txId },
          {
            $set: {
              paymentId: p.txId,
              orderId: p.txId,
              inquiryId: p.inquiryId,
              eventId: octEvent?.id || 'prog-25oct-mega-seminar-2026',
              amount: p.amountRupees,
              currency: 'INR',
              status: 'captured',
              method: 'upi',
              provider: 'phonepe',
              capturedAt: p.paidAt
            }
          },
          { upsert: true }
        );

        // 3. Ensure official QR pass is created
        try {
          const pass = await qrPassService.ensurePass(p.regDoc, octEvent);
          console.log(`     ✅ Approved, Payment Captured, Pass Issued (Pass ID: ${pass?.passId || p.inquiryId})`);
        } catch (passErr) {
          console.warn(`     Pass issuance notice for ${p.inquiryId}:`, passErr.message);
        }
      }
    }
    console.log('');
  } else {
    console.log('🎉 No pending payments waiting for approval! All matched payments are already captured.\n');
  }

  if (results.unmatchedPayments.length > 0) {
    console.log('--- UNMATCHED BANK TRANSACTIONS ---');
    results.unmatchedPayments.forEach(u => {
      console.log(`  • ID: ${u.txId} | UTR: ${u.utr} | ₹${u.amountRupees} | From: ${u.customer} | Note: "${u.note}" | Date: ${u.date}`);
    });
    console.log('');
  }

  await mongoose.disconnect();
  console.log('Reconciliation run complete.');
}

reconcileTrueUpiTransactions().catch(console.error);
