import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

try {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const k = trimmed.slice(0, idx).trim();
        const v = trimmed.slice(idx + 1).trim();
        if (!process.env[k]) process.env[k] = v;
      }
    }
  }
} catch (e) {}

async function checkRecentLogs() {
  const uri = process.env.PROD_MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.db;

  const cols = await db.listCollections().toArray();
  console.log('Collections:', cols.map(c => c.name));

  // Check jobs
  if (cols.some(c => c.name === 'jobs')) {
    const recentJobs = await db.collection('jobs').find({}).sort({ updatedAt: -1 }).limit(10).toArray();
    console.log('\nRecent jobs:', recentJobs);
  }

  // Check notifications
  if (cols.some(c => c.name === 'notifications')) {
    const recentNotifs = await db.collection('notifications').find({}).sort({ createdAt: -1 }).limit(10).toArray();
    console.log('\nRecent notifications:', recentNotifs);
  }

  // Check audit_logs or audit
  for (const c of cols) {
    if (c.name.includes('audit') || c.name.includes('log') || c.name.includes('err')) {
      const docs = await db.collection(c.name).find({}).sort({ createdAt: -1, timestamp: -1, _id: -1 }).limit(5).toArray();
      console.log(`\nCollection ${c.name} recent docs:`, docs);
    }
  }

  await mongoose.disconnect();
  process.exit(0);
}

checkRecentLogs().catch(console.error);
