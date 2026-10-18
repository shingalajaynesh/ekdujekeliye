import fs from 'fs';
import path from 'path';

['.env', '.env.production', 'backend/.env', 'backend/.env.production'].forEach(f => {
  const p = path.resolve(f);
  if (fs.existsSync(p)) {
    const content = fs.readFileSync(p, 'utf-8');
    const hasOctRzp = content.includes('OCT25_RAZORPAY_KEY_ID');
    const hasRzp = content.includes('RAZORPAY_KEY_ID');
    const hasPhonePe = content.includes('PHONEPE_API_KEY');
    console.log(`${f}: exists, hasOctRzp=${hasOctRzp}, hasRzp=${hasRzp}, hasPhonePe=${hasPhonePe}`);
  }
});
