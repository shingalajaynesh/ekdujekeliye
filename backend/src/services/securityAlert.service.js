import { AuditLog } from '../models/AuditLog.js';
import { env, getMetaGraphApiUrl } from '../config/env.js';

const SUPER_ADMIN_PHONE = '918320594829';

/**
 * Dispatch High Warning Security Alert and persist to MongoDB AuditLog
 * Sends immediate WhatsApp alert to Super Admin (+91 8320594829)
 */
export async function sendSecurityAlert({
  type,
  severity = 'HIGH', // 'CRITICAL' | 'HIGH' | 'INFO'
  actorPhone = '',
  actorName = '',
  actorRole = '',
  ip = '',
  location = '',
  userAgent = '',
  targetUrl = '',
  details = ''
}) {
  const istTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium'
  }).format(new Date());

  const locationStr = typeof location === 'object' && location !== null
    ? (location.formatted || `${location.city || ''}, ${location.region || ''}, ${location.country || ''}`.trim())
    : (String(location || '').trim() || 'Location resolving...');

  // 1. Persist to MongoDB AuditLog Collection for full telemetry & audit trails
  try {
    const cleanActorPhone = String(actorPhone || '').replace(/\D/g, '').slice(-10);
    await AuditLog.create({
      userId: cleanActorPhone || 'anonymous',
      actorPhone: cleanActorPhone,
      actorName: actorName || '',
      role: actorRole || 'UNKNOWN',
      category: 'AUTH',
      action: type,
      entityType: 'SECURITY_ALERT',
      entityId: cleanActorPhone || ip || 'unknown',
      summary: details || `${type} (${actorName || cleanActorPhone || 'Unknown'})`,
      status: severity === 'CRITICAL' ? 'DENIED' : 'SUCCESS',
      location: locationStr,
      metadata: {
        severity,
        actorName,
        actorPhone: cleanActorPhone,
        actorRole,
        location: locationStr,
        targetUrl,
        details,
        timestampIST: istTime,
        timestamp: new Date().toISOString()
      },
      ip: ip || 'unknown',
      userAgent: userAgent || 'unknown'
    });
  } catch (err) {
    console.error('[SecurityAlert] Failed to write AuditLog:', err.message);
  }

  // 2. Format alert notification message
  const alertHeader = severity === 'CRITICAL' || severity === 'HIGH'
    ? '🚨 *HIGH SECURITY WARNING* 🚨\n*Ek Duje Ke Liye Security Shield*'
    : 'ℹ️ *Security Notification*\n*Ek Duje Ke Liye Operations*';

  const body = `${alertHeader}

⚠️ *Event:* ${type}
👤 *User:* ${actorName || 'Unknown'} (+91 ${actorPhone})
🛡️ *Role:* ${actorRole || 'UNAUTHORIZED'}
🌐 *IP Address:* ${ip || 'Unknown'}
📍 *Location:* ${locationStr}
📱 *Device:* ${(userAgent || 'Unknown').slice(0, 90)}
🔗 *Target:* ${targetUrl || 'Portal Access'}
🕒 *Time:* ${istTime} (IST)
📝 *Details:* ${details}

_Action:_ ${severity === 'CRITICAL' || severity === 'HIGH' ? '🚨 HIGH WARNING TRIGGERED' : '✅ LOGGED & MONITORED'}`;

  // Log to console
  console.log(`\n==================================================`);
  console.log(`[SECURITY ALERT - ${severity}] ${type}`);
  console.log(`Actor: ${actorName} (+91 ${actorPhone}) | Role: ${actorRole}`);
  console.log(`IP: ${ip} | URL: ${targetUrl}`);
  console.log(`Details: ${details}`);
  console.log(`==================================================\n`);

  // 3. Dispatch WhatsApp alert to +91 8320594829
  if (env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID) {
    try {
      const metaUrl = getMetaGraphApiUrl(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`);
      const payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: SUPER_ADMIN_PHONE,
        type: 'text',
        text: { preview_url: false, body }
      };

      const res = await fetch(metaUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        console.warn('[SecurityAlert] Meta API dispatch response:', data.error?.message || res.status);
      } else {
        console.log(`[SecurityAlert] WhatsApp security alert successfully dispatched to +${SUPER_ADMIN_PHONE}`);
      }
    } catch (err) {
      console.warn('[SecurityAlert] WhatsApp dispatch exception:', err.message);
    }
  }
}
