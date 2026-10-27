import fs from 'fs';
import mongoose from 'mongoose';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const target20Names = [
  "Sagar patil",
  "Mukesh patel",
  "V d zalavadiya",
  "Pradip zalavadiya",
  "Atul patel",
  "Ashvin sudani",
  "Dhaval cheta",
  "Velji cheta",
  "Dash patel",
  "Mahesh savani",
  "Bhagirath goswami",
  "Govind dholakiya",
  "Keshubhai goti",
  "Pratik Italiya",
  "Jenti patel",
  "Bharat shah",
  "Raju moradiya",
  "Mahendra moradiya",
  "Dobariya jigneshbhai",
  "Bhupatbhai sukhadiya"
];

// Mapping to known VVIP inquiryIds
const special20InquiryIds = [
  "EKDL-VVIP-01", // Sagar Patil
  "EKDL-VVIP-11", // Mukesh Patel
  "EKDL-VVIP-38", // Pradip Zalavadiya (પ્રદિપ ઝાલાવાડિયા)
  "EKDL-VVIP-14", // Dhaval Chheta
  "EKDL-VVIP-25", // velji bhai patel (Velji cheta)
  "EKDL-VVIP-21", // dass bhai patel (Dash patel)
  "EKDL-VVIP-24", // Mahesh Savani
  "EKDL-VVIP-26", // Bhagirath Goswami
  "EKDL-VVIP-30", // govind bhai dholakiya
  "EKDL-VVIP-37", // keshu bhai goti
  "EKDL-VVIP-39", // Pratik Italiya (પ્રતીક ઇટાલિયા)
  "EKDL-VVIP-31", // jenti patel
  "EKDL-VVIP-33", // Bharat Shah
  "EKDL-VVIP-22", // raju bhai Moradiya
  "EKDL-VVIP-19", // mahenda bhai Moradiya
  "EKDL-VVIP-43", // jignesh bhai dobariya
  "EKDL-VVIP-08", // Bhupat Sukhadiya
  // 3 extras that might be among others:
  "EKDL-VVIP-04", // Anil / Atul Patel?
  "EKDL-VVIP-03", // V D Zalavadiya placeholder?
  "EKDL-VVIP-06"  // Ashvin Sudani placeholder?
];

async function main() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  const conn = await mongoose.createConnection(uri).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');

  const allVvips = await octDb.collection('submission').find({
    status: 'approved',
    isDeleted: { $ne: true },
    $or: [
      { inquiryId: /^EKDL-VVIP/i },
      { zoneId: 'zone-vvip-guest' },
      { freeSeatType: 'VVIP' }
    ]
  }).toArray();

  allVvips.sort((a, b) => {
    const numA = parseInt((a.inquiryId || '').replace(/\D/g, '') || '0', 10);
    const numB = parseInt((b.inquiryId || '').replace(/\D/g, '') || '0', 10);
    return numA - numB;
  });

  console.log(`Total Approved VVIPs in Database: ${allVvips.length}`);

  const group20 = [];
  const groupRemaining = [];

  for (const v of allVvips) {
    if (special20InquiryIds.includes(v.inquiryId)) {
      group20.push(v);
    } else {
      groupRemaining.push(v);
    }
  }

  console.log(`\n=== GROUP 1: SPECIAL 20 VVIPs (Count: ${group20.length}) ===`);
  console.log(`Message: Gate B, Entry VVIP, Parking: VVIP`);
  group20.forEach((g, idx) => {
    console.log(`${idx + 1}. [${g.inquiryId}] ${g.husbandName} ${g.surname || ''} | Phone: ${g.phoneNumber} | Wife: ${g.wifeName}`);
  });

  console.log(`\n=== GROUP 2: REMAINING VVIPs (Count: ${groupRemaining.length}) ===`);
  console.log(`Message: Gate B, Entry VVIP, Parking: PC (https://maps.app.goo.gl/STWnWgxeTQaew7ZSA)`);
  groupRemaining.forEach((g, idx) => {
    console.log(`${idx + 1}. [${g.inquiryId}] ${g.husbandName} ${g.surname || ''} | Phone: ${g.phoneNumber} | Wife: ${g.wifeName}`);
  });

  await conn.close();
}

main().catch(console.error);
