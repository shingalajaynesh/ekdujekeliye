import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const envPath = path.resolve(process.cwd(), '.env');
fs.readFileSync(envPath, 'utf-8').split('\n').forEach(l => {
  const m = l.match(/^([^#=]+)=(.*)$/);
  if (m) process.env[m[1].trim()] = m[2].trim();
});

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
await mongoose.connect(uri, { family: 4 });
const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

const distinctProgIds = await octDb.collection('submission').distinct('programId');
const distinctDates = await octDb.collection('submission').distinct('programDate');
const total = await octDb.collection('submission').countDocuments();
const totalNotDel = await octDb.collection('submission').countDocuments({ isDeleted: { $ne: true } });

console.log('Total submissions:', total, 'Not deleted:', totalNotDel);
console.log('Distinct programIds:', distinctProgIds);
console.log('Distinct programDates:', distinctDates);

const octEvents = await octDb.collection('program').find().toArray();
console.log('Oct25 Programs count:', octEvents.length);
console.log('Oct25 Programs:', octEvents.map(e => ({ id: e.id, slug: e.slug, date: e.date, name: e.name })));

await mongoose.disconnect();
