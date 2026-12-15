/**
 * PURPOSE: Submit the post-event talk video + feedback WhatsApp template to Meta.
 * TEMPLATE: edkl_post_event_video_feedback_v2 (UTILITY, gu)
 *   - BODY {{1}} customerName, {{2}} eventName, {{3}} registration (inquiry) ID
 *   - BUTTON 0 (static URL): talk video hosted on R2 public bucket
 *   - BUTTON 1 (dynamic URL): https://www.ekdujekeliye.in/feedback/{{1}} (feedbackToken)
 * USAGE: node --env-file=.env.production scripts/submit_post_event_video_feedback_template.mjs <videoUrl>
 *        node --env-file=.env.production scripts/submit_post_event_video_feedback_template.mjs --status
 */
import { env } from '../src/config/env.js';

const TEMPLATE_NAME = 'edkl_post_event_video_feedback_v2'; // v1 was re-categorised MARKETING by Meta
const graph = (p) => `https://graph.facebook.com/${env.META_GRAPH_API_VERSION || 'v21.0'}/${p}`;

async function checkStatus() {
  const res = await fetch(graph(`${env.WHATSAPP_WABA_ID}/message_templates?name=${TEMPLATE_NAME}&fields=name,status,category,language,rejected_reason`), {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const data = await res.json();
  console.log(JSON.stringify(data.data || data, null, 2));
}

async function submit(videoUrl) {
  if (!/^https:\/\//.test(videoUrl || '')) throw new Error('Pass the public https video URL as the first argument.');
  // v2 wording is a factual follow-up to the couple's own registration (no promotional copy),
  // because Meta re-categorised the v1 "watch this talk" wording as MARKETING.
  const bodyText = [
    'નમસ્તે {{1}},',
    '',
    'આપે નોંધણી કરાવેલ {{2}} કાર્યક્રમ (Registration ID: {{3}}) અંગેની માહિતી:',
    '',
    'કાર્યક્રમમાં મનીષભાઈએ આપેલ પ્રવચનનું રેકોર્ડિંગ નીચે "વિડિયો જુઓ" બટનમાં ઉપલબ્ધ છે.',
    '',
    'આ કાર્યક્રમ માટેનું આપનું ફીડબેક ફોર્મ "પ્રતિભાવ આપો" બટન દ્વારા ભરી શકો છો.',
    '',
    'આભાર,',
    'Ek Duje Ke Liye'
  ].join('\n');

  const payload = {
    name: TEMPLATE_NAME,
    category: 'UTILITY',
    language: 'gu',
    components: [
      { type: 'BODY', text: bodyText, example: { body_text: [['Jaynesh & Pooja', 'Ek Duje Ke Liye Seminar', 'EK13-INQ-001']] } },
      { type: 'FOOTER', text: 'Ek Duje Ke Liye' },
      {
        type: 'BUTTONS',
        buttons: [
          { type: 'URL', text: 'વિડિયો જુઓ', url: videoUrl },
          { type: 'URL', text: 'પ્રતિભાવ આપો', url: 'https://www.ekdujekeliye.in/feedback/{{1}}', example: ['EK13-01'] }
        ]
      }
    ]
  };

  const res = await fetch(graph(`${env.WHATSAPP_WABA_ID}/message_templates`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  console.log('META SUBMIT RESPONSE:', JSON.stringify(data, null, 2));
  if (data.id) {
    await new Promise((r) => setTimeout(r, 6000));
    await checkStatus();
  }
}

const arg = process.argv[2];
(arg === '--status' ? checkStatus() : submit(arg)).catch((err) => {
  console.error(err);
  process.exit(1);
});
