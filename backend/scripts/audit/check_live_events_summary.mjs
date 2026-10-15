import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
let superPass = 'Manish@1177';
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (key === 'SUPER_ADMIN_PASSWORD') superPass = val;
      }
    });
    break;
  }
}

const { createSessionToken } = await import('../../src/modules/auth/auth.service.js');
const session = createSessionToken({
  role: 'SUPER_ADMIN',
  identifier: '918320594829',
  phone: '8320594829',
  name: 'Super Administrator',
  assignedEvents: [],
  unlockedUntil: Math.floor(Date.now() / 1000) + 86400
});
const token = session.token;

console.log('Fetching live /api/admin/events/summary with SUPER_ADMIN token...');
try {
  const res = await fetch('https://www.ekdujekeliye.in/api/admin/events/summary', {
    headers: {
      Authorization: `Bearer ${token}`,
      Cookie: `edkl_session=${token}`
    }
  });
  console.log('Status:', res.status);
  const data = await res.json();
  console.log(`Live summary returned ${Array.isArray(data) ? data.length : typeof data} items:`);
  if (Array.isArray(data)) {
    data.forEach(d => console.log('  -', { id: d.id, name: d.name, date: d.date, status: d.status, visibleToAdmin: d.visibleToAdmin, visibleToStaff: d.visibleToStaff }));
  } else {
    console.log(data);
  }
} catch (e) {
  console.error('Fetch error:', e.message);
}
