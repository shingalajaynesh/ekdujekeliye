import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Read env variables directly from backend/.env
const envPath = path.resolve('.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

const TEMPLATE_NAME = 'edkl_gst_invoice_pass_reminder_v1';
const WABA_ID = env.WHATSAPP_WABA_ID;
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;
const API_VERSION = env.META_GRAPH_API_VERSION || 'v21.0';

async function checkStatus() {
  const checkUrl = `https://graph.facebook.com/${API_VERSION}/${WABA_ID}/message_templates?name=${TEMPLATE_NAME}&fields=name,status,category,language,rejected_reason`;
  const res = await fetch(checkUrl, {
    headers: { Authorization: `Bearer ${ACCESS_TOKEN}` }
  });
  const data = await res.json();
  const template = data.data?.find(t => t.name === TEMPLATE_NAME && t.language === 'gu');
  console.log('Template on Meta:', template ? {
    name: template.name,
    status: template.status,
    category: template.category,
    language: template.language,
    rejected_reason: template.rejected_reason
  } : 'NOT_FOUND');
  return template?.status;
}

async function main() {
  console.log('Checking status...');
  const status = await checkStatus();
}

main().catch(console.error);
