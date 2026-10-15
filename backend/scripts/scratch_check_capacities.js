import mongoose from 'mongoose';

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

async function run() {
  const conn = await mongoose.connect(uri);
  const db = conn.connection.db;

  console.log('=== CHECKING ALL EVENTS IN ekdujekeliye.program ===');
  const programs = await db.collection('program').find({}).sort({ date: 1 }).toArray();
  for (const p of programs) {
    let query = { programId: p.id };
    if (p.id === 'prog-2026-09-07') {
      query = { $or: [{ programId: p.id }, { programId: 'prog-1787844365699-01' }, { programDate: '2026-09-07' }] };
    } else if (p.id === 'prog-2026-09-19' || p.date === '2026-09-19') {
      query = { $or: [{ programId: p.id }, { programDate: '2026-09-19' }] };
    }
    const approved = await db.collection('submission').countDocuments({ ...query, status: 'approved' });
    const total = await db.collection('submission').countDocuments(query);
    console.log(`[${p.id}] Date: ${p.date} | City: ${p.city} | Name: "${p.name}"`);
    console.log(`    Capacity: ${p.capacity} | Approved: ${approved} | Total: ${total} | Status: "${p.status}" | isHousefull: ${p.isHousefull}`);
  }

  // Check 25 Oct in ekdujekeliye_oct25
  const octDb = conn.connection.useDb('ekdujekeliye_oct25');
  const octPrograms = await octDb.collection('program').find({}).toArray();
  console.log('\n=== CHECKING EVENTS IN ekdujekeliye_oct25.program ===');
  for (const p of octPrograms) {
    const octApproved = await octDb.collection('submission').countDocuments({ status: 'approved' });
    const octTotal = await octDb.collection('submission').countDocuments({});
    console.log(`[${p.id}] Date: ${p.date} | City: ${p.city} | Name: "${p.name}"`);
    console.log(`    Capacity: ${p.capacity} | Approved: ${octApproved} | Total: ${octTotal} | Status: "${p.status}" | isHousefull: ${p.isHousefull}`);
  }

  await mongoose.disconnect();
}

run().catch(console.error);
