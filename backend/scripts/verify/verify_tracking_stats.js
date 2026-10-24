/**
 * Verification test for getPublicTrackingStats logic
 */
import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';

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

async function testStats(rawCode) {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  const client = new MongoClient(uri);
  await client.connect();

  const priDb = client.db('ekdujekeliye');
  const octDb = client.db('ekdujekeliye_oct25');

  const TRACKING_ALIASES = {
    'GJ05': 'YARITU',
    'GJ-05': 'YARITU',
    'GJ05YARITU': 'YARITU',
    'YARRITU': 'YARITU',
    'JAYDEEPBHAIVEKARIYA': 'JAYDEEP',
    'JAYDEEPBHAI': 'JAYDEEP',
    'CALLING': 'EKDL',
    'EKDLCALLING': 'EKDL',
    'CALLINGTEAM': 'EKDL',
    'MILANGHADIYA': 'MILAN',
    'JIGRAA': 'MILAN',
    'JIGRAAEVENT': 'MILAN'
  };
  const code = TRACKING_ALIASES[rawCode] || rawCode;

  let link = await priDb.collection('tracking_links').findOne({
    $or: [{ code }, { code: rawCode }],
    status: 'ACTIVE'
  });
  if (!link) {
    link = await octDb.collection('tracking_links').findOne({
      $or: [{ code }, { code: rawCode }],
      status: 'ACTIVE'
    });
  }

  const member = await priDb.collection('team100_members').findOne({
    status: 'ACTIVE',
    $or: [
      { referralCode: code },
      { referralCode: rawCode },
      { 'promoCodes.code': code },
      { 'promoCodes.code': rawCode }
    ]
  });

  const codeAliases = Array.from(new Set([code, rawCode, link?.code].filter(Boolean)));
  if (code === 'YARITU' || rawCode === 'GJ05' || link?.code === 'YARITU') {
    codeAliases.push('YARITU', 'GJ05', 'GJ-05', 'GJ05YARITU', 'YARRITU');
  }

  const regOrConditions = [
    ...(link ? [{ trackingLinkId: link._id }] : []),
    { trackingLinkCode: { $in: codeAliases } },
    { team100ReferralCode: { $in: codeAliases } },
    ...(link ? [{ team100MemberName: link.name }] : []),
    { 'promoCode.code': { $in: codeAliases.map(c => new RegExp(`^${c}`, 'i')) } }
  ];
  if (member?._id) {
    regOrConditions.push({ team100MemberId: member._id });
  }

  const confirmedRegs = await octDb.collection('submission').find({
    isDeleted: { $ne: true },
    $and: [
      { $or: regOrConditions },
      {
        $or: [
          { status: 'approved' },
          { 'payment.status': 'captured' }
        ]
      }
    ]
  }).toArray();

  const quota = link?.quota || member?.allocatedSeats || member?.targetCount || null;
  const remaining = quota ? Math.max(0, quota - confirmedRegs.length) : null;

  console.log(`\n=== Stats for code: "${rawCode}" (resolved: "${code}") ===`);
  console.log(`Partner Name: ${link?.name || member?.name}`);
  console.log(`Confirmed Registrations: ${confirmedRegs.length}`);
  console.log(`Quota: ${quota}, Remaining: ${remaining}`);
  console.log(`Couples sample:`);
  confirmedRegs.slice(0, 3).forEach((r, idx) => {
    console.log(`  [${idx+1}] ${r.husbandName} & ${r.wifeName} | Inq: ${r.inquiryId} | RefCode: ${r.team100ReferralCode} | TrackCode: ${r.trackingLinkCode}`);
  });

  await client.close();
}

async function run() {
  for (const c of ['YARITU', 'GJ05', 'HARDIK', 'JAYDEEP', 'EKDL', 'CALLING']) {
    await testStats(c);
  }
}

run().catch(console.error);
