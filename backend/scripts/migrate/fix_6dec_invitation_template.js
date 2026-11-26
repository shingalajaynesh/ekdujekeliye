/**
 * PURPOSE:
 * Repair the 6 Dec 2026 Surat event (`prog-2026-12-06`) invitation card template
 * configuration so attendees receive personalized circular-cutout PNG composite
 * cards with Registration ID placed cleanly in the top-right white pill box:
 * - Auto-scans `cardTemplateUrl` via `invitationCardService.detectTemplateMetrics`
 * - Sets `personalizedInvitationEnabled: true`, `photoShape: 'circle'`,
 *   detected `heartX/Y/Width/Height` and `idBoxX/Y/Width/Height` + `idBoxColor: '#7A0C1E'`
 * - Invalidates stale `invitationHash` / `invitationCardUrl` on `prog-2026-12-06` (`EK09-*`)
 *   registrations and queued WhatsApp invitation images
 * - Optionally renders a verification JPEG into scratch via `--render-sample=<outPath>`
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: program (`Event`), submission (`Registration`), whatsapp_messages (`WhatsappMessage`)
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run on test database (`backend/.env`).
 * - Execute test: node backend/scripts/migrate/fix_6dec_invitation_template.js --apply
 * - Inspect prod: node backend/scripts/migrate/fix_6dec_invitation_template.js --prod
 * - Execute prod: node backend/scripts/migrate/fix_6dec_invitation_template.js --apply --allow-production
 *
 * ROLLBACK:
 * - Pre-mutation snapshot written to backend/scripts/migrate/backups/
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { Event } from '../../src/models/Event.js';
import { Registration } from '../../src/models/Registration.js';
import { WhatsappMessage } from '../../src/models/WhatsappMessage.js';
import { invitationCardService } from '../../src/services/invitationCard.service.js';

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;
const renderArg = process.argv.find((a) => a.startsWith('--render-sample='));
const renderSamplePath = renderArg ? renderArg.split('=').slice(1).join('=') : '';

if (isApply && isProdTarget && !isAllowProduction) {
  console.error('[ERROR] Production writes require --allow-production');
  process.exit(1);
}

const envFile = isProdTarget ? 'backend/.env.production' : 'backend/.env';
if (!fs.existsSync(envFile)) {
  console.error(`[ERROR] Env file not found: ${envFile}`);
  process.exit(1);
}

let mongoUri = '';
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (trimmed.startsWith('MONGO_URI=')) {
    mongoUri = trimmed.substring('MONGO_URI='.length).replace(/^["']|["']$/g, '').trim();
    break;
  }
}

function maskUri(uri) {
  return uri.replace(/(mongodb(?:\+srv)?:\/\/[^:]+:)([^@]+)(@)/, '$1***$3');
}

async function run() {
  console.log(`[Mode] ${isApply ? 'APPLY' : 'DRY-RUN'} | Target: ${isProdTarget ? 'PRODUCTION' : 'TEST'} (${maskUri(mongoUri)})`);
  await mongoose.connect(mongoUri, { family: 4, serverSelectionTimeoutMS: 20000 });
  const dbName = mongoose.connection.db.databaseName;
  console.log(`[Connected] Database: ${dbName}`);

  const event = await Event.findOne({
    $or: [{ id: 'prog-2026-12-06' }, { slug: 'surat-6-december-2026' }]
  });

  if (!event) {
    console.log('[Skip] Event prog-2026-12-06 not found in this database.');
    await mongoose.disconnect();
    return;
  }

  const tplUrl = event.cardTemplateUrl || event.cardTemplate || '';
  console.log('[Current Event]', {
    id: event.id,
    slug: event.slug,
    name: event.name,
    personalizedInvitationEnabled: event.personalizedInvitationEnabled,
    cardTemplateUrl: tplUrl,
    photoShape: event.photoShape,
    heartX: event.heartX,
    heartY: event.heartY,
    heartWidth: event.heartWidth,
    heartHeight: event.heartHeight,
    idBoxX: event.idBoxX,
    idBoxY: event.idBoxY,
    idBoxWidth: event.idBoxWidth,
    idBoxHeight: event.idBoxHeight,
    idBoxColor: event.idBoxColor
  });

  let metrics = {
    heartX: 110,
    heartY: 147,
    heartWidth: 360,
    heartHeight: 360,
    photoShape: 'circle',
    idBoxX: 412,
    idBoxY: 35,
    idBoxWidth: 137,
    idBoxHeight: 26
  };

  if (tplUrl && tplUrl.startsWith('http')) {
    try {
      const res = await fetch(tplUrl);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        metrics = await invitationCardService.detectTemplateMetrics(buf);
        console.log('[Detected Template Metrics from Live PNG]', metrics);
      }
    } catch (err) {
      console.warn('[Warn] Could not fetch template URL for metric scan, using measured fallback:', err.message);
    }
  }

  const regFilter = {
    $or: [
      { programId: event.id },
      { programId: event.slug },
      { inquiryId: /^EK09-/i }
    ],
    isDeleted: { $ne: true }
  };
  const affectedRegs = await Registration.find(regFilter)
    .select('inquiryId programId invitationHash invitationCardUrl couplePhoto status')
    .lean();
  console.log(`[Matched Registrations] ${affectedRegs.length} registrations`);

  if (isApply) {
    const backupDir = path.resolve('backend/scripts/migrate/backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `prog_6dec_backup_${dbName}_${stamp}.json`);
    fs.writeFileSync(
      backupPath,
      JSON.stringify({ event: event.toObject(), affectedRegistrations: affectedRegs }, null, 2)
    );
    console.log(`[Backup] Saved to ${backupPath}`);

    event.personalizedInvitationEnabled = true;
    event.photoShape = metrics.photoShape || 'circle';
    event.heartX = metrics.heartX;
    event.heartY = metrics.heartY;
    event.heartWidth = metrics.heartWidth;
    event.heartHeight = metrics.heartHeight;
    if (metrics.idBoxX != null && metrics.idBoxY != null && metrics.idBoxWidth) {
      event.idBoxX = metrics.idBoxX;
      event.idBoxY = metrics.idBoxY;
      event.idBoxWidth = metrics.idBoxWidth;
      event.idBoxHeight = metrics.idBoxHeight;
      event.idBoxColor = '#7A0C1E';
    }
    await event.save();

    const regRes = await Registration.updateMany(regFilter, {
      $set: { invitationHash: null, invitationCardUrl: null, invitationKey: null }
    });
    const waRes = await WhatsappMessage.updateMany(
      {
        eventId: { $in: [event.id, event.slug].filter(Boolean) },
        status: 'QUEUED',
        $or: [{ messageType: 'invitation' }, { templateName: 'edkl_personal_invitation_24h_v2' }]
      },
      {
        $set: {
          'templateParameters.headerImageUrl': null,
          'templateParameters.imageUrl': null,
          'templateParameters.invitationImageUrl': null
        }
      }
    );

    console.log('[Applied]', {
      updatedEvent: event.id,
      photoShape: event.photoShape,
      coords: [event.heartX, event.heartY, event.heartWidth, event.heartHeight],
      idBox: [event.idBoxX, event.idBoxY, event.idBoxWidth, event.idBoxHeight, event.idBoxColor],
      clearedRegs: regRes.modifiedCount,
      clearedQueuedWhatsapp: waRes.modifiedCount
    });
  }

  if (renderSamplePath) {
    const sampleReg =
      await Registration.findOne({ inquiryId: 'EK09-WH-378', isDeleted: { $ne: true } }).lean() ||
      await Registration.findOne({ ...regFilter, couplePhoto: { $nin: [null, ''] } }).lean() ||
      affectedRegs[0];
    if (sampleReg) {
      const renderedEvent = {
        ...(event.toObject ? event.toObject() : event),
        personalizedInvitationEnabled: true,
        photoShape: metrics.photoShape || 'circle',
        heartX: metrics.heartX,
        heartY: metrics.heartY,
        heartWidth: metrics.heartWidth,
        heartHeight: metrics.heartHeight,
        idBoxX: metrics.idBoxX ?? 412,
        idBoxY: metrics.idBoxY ?? 35,
        idBoxWidth: metrics.idBoxWidth ?? 137,
        idBoxHeight: metrics.idBoxHeight ?? 26,
        idBoxColor: '#7A0C1E'
      };
      const jpgBuf = await invitationCardService.generateOfficialCardBuffer(sampleReg, renderedEvent);
      fs.mkdirSync(path.dirname(renderSamplePath), { recursive: true });
      fs.writeFileSync(renderSamplePath, jpgBuf);
      console.log(`[Rendered Sample] ${sampleReg.inquiryId} -> ${renderSamplePath} (${jpgBuf.length} bytes)`);
    }
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[Fatal]', err);
  try {
    await mongoose.disconnect();
  } catch (_) {}
  process.exit(1);
});
