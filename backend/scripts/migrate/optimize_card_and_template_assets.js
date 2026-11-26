/**
 * PURPOSE:
 * Compress heavy multi-megabyte PNG frames & invitation card templates into fast
 * 1080x1920 WebP assets (~10x-17x smaller) while keeping optimized PNG fallbacks intact,
 * and update MongoDB `eventcards` & `program` (prog-2026-12-06) with exact aligned metrics.
 *
 * COLLECTIONS / PROVIDERS:
 * - Local: frontend/public/images/frames/*.{webp,png}, frontend/public/frame_template.{webp,png}
 * - Cloudflare R2: edkl-public-media (`event-assets/event_cardTemplate_prog-2026-12-06_opt.webp`)
 * - MongoDB: eventcards, program, submission
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run on test database (`backend/.env`).
 * - Execute test: node backend/scripts/migrate/optimize_card_and_template_assets.js --apply
 * - Inspect prod: node backend/scripts/migrate/optimize_card_and_template_assets.js --prod
 * - Execute prod: node backend/scripts/migrate/optimize_card_and_template_assets.js --apply --allow-production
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
import sharp from 'sharp';
import { EventCard } from '../../src/models/EventCard.js';
import { Event } from '../../src/models/Event.js';
import { Registration } from '../../src/models/Registration.js';
import { detectFrameMetricsAndCutout, optimizeOverlayToWebp } from '../../src/modules/event-card/eventCard.service.js';
import { r2Provider } from '../../src/integrations/r2/r2.provider.js';

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;

if (isApply && isProdTarget && !isAllowProduction) {
  console.error('[ERROR] Production writes require --allow-production');
  process.exit(1);
}

const envFile = isProdTarget ? 'backend/.env.production' : 'backend/.env';
let mongoUri = '';
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (trimmed.startsWith('MONGO_URI=')) {
    mongoUri = trimmed.substring('MONGO_URI='.length).replace(/^["']|["']$/g, '').trim();
    break;
  }
}

async function optimizeLocalAssets() {
  const targets = [
    { src: 'frontend/public/images/frames/couple_invite_28oct.png', maxW: 1080, maxH: 1920 },
    { src: 'frontend/public/images/frames/couple_invite_28nov.png', maxW: 1080, maxH: 1920 },
    { src: 'frontend/public/images/frames/couple_invite_25oct.png', maxW: 1080, maxH: 1499 },
    { src: 'frontend/public/frame_template.png', maxW: 847, maxH: 1505 }
  ];

  const metricsMap = {};
  for (const t of targets) {
    if (!fs.existsSync(t.src)) continue;
    const raw = fs.readFileSync(t.src);
    const webpBuf = await optimizeOverlayToWebp(raw, t.maxW, t.maxH);
    const pngBuf = await sharp(raw)
      .ensureAlpha()
      .resize(t.maxW, t.maxH, { fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true, quality: 92 })
      .toBuffer();

    const webpPath = t.src.replace(/\.png$/i, '.webp');
    const relWebpUrl = '/' + webpPath.replace(/^frontend\/public\//, '');
    const metrics = await detectFrameMetricsAndCutout(webpBuf);
    metricsMap[t.src] = { webpPath, relWebpUrl, metrics, beforeKB: Math.round(raw.length / 1024), webpKB: Math.round(webpBuf.length / 1024), pngKB: Math.round(pngBuf.length / 1024) };

    console.log(`[Asset Plan] ${t.src}: ${Math.round(raw.length / 1024)} KB -> WebP ${Math.round(webpBuf.length / 1024)} KB | Optimized PNG ${Math.round(pngBuf.length / 1024)} KB (${metrics.frameWidth}x${metrics.frameHeight} ${metrics.archGeometry.shape})`);
    if (isApply) {
      fs.writeFileSync(webpPath, webpBuf);
      // Keep matching .png URL also fast (only replace if smaller)
      if (pngBuf.length < raw.length) {
        fs.writeFileSync(t.src, pngBuf);
      }
    }
  }
  return metricsMap;
}

async function run() {
  console.log(`[Mode] ${isApply ? 'APPLY' : 'DRY-RUN'} | Target: ${isProdTarget ? 'PRODUCTION' : 'TEST'}`);
  const metricsMap = await optimizeLocalAssets();

  await mongoose.connect(mongoUri, { family: 4, serverSelectionTimeoutMS: 20000 });
  const dbName = mongoose.connection.db.databaseName;
  console.log(`[Connected] Database: ${dbName}`);

  const cards = await EventCard.find({}).lean();
  const ev6Dec = await Event.findOne({ $or: [{ id: 'prog-2026-12-06' }, { slug: 'surat-6-december-2026' }] }).lean();

  if (isApply) {
    const backupDir = path.resolve('backend/scripts/migrate/backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.writeFileSync(
      path.join(backupDir, `asset_opt_backup_${dbName}_${stamp}.json`),
      JSON.stringify({ cards, ev6Dec }, null, 2)
    );
  }

  for (const card of cards) {
    const u = String(card.frameImageUrl || '');
    const localMatch = Object.entries(metricsMap).find(([k]) => u.endsWith(k.replace(/^frontend\/public/, '')));
    if (localMatch) {
      const [srcPath, info] = localMatch;
      const baseName = path.basename(srcPath, '.png');
      let targetUrl = info.relWebpUrl;
      if (isApply && r2Provider.enabled) {
        const webpBuf = fs.readFileSync(info.webpPath);
        targetUrl = await r2Provider.upload({
          data: webpBuf,
          folder: 'frames',
          filename: `${baseName}_opt.webp`,
          bucket: r2Provider.publicBucket,
          contentType: 'image/webp'
        });
      }
      console.log(`[EventCard Update Plan] slug=${card.slug}: ${u} -> ${targetUrl} (${info.metrics.frameWidth}x${info.metrics.frameHeight})`);
      if (isApply) {
        await EventCard.updateOne(
          { _id: card._id },
          {
            $set: {
              frameImageUrl: targetUrl,
              frameWidth: info.metrics.frameWidth,
              frameHeight: info.metrics.frameHeight,
              archGeometry: info.metrics.archGeometry
            }
          }
        );
      }
    } else if (u.startsWith('http') && !u.endsWith('.webp')) {
      try {
        const res = await fetch(u);
        if (res.ok) {
          const raw = Buffer.from(await res.arrayBuffer());
          if (raw.length > 450 * 1024) {
            const webpBuf = await optimizeOverlayToWebp(raw, 1080, 1920);
            const metrics = await detectFrameMetricsAndCutout(webpBuf);
            console.log(`[EventCard R2 Optimize] slug=${card.slug}: ${Math.round(raw.length / 1024)} KB -> ${Math.round(webpBuf.length / 1024)} KB`);
            if (isApply && r2Provider.enabled) {
              const newUrl = await r2Provider.upload({
                data: webpBuf,
                folder: 'frames',
                filename: `frame_${card.slug}_opt.webp`,
                bucket: r2Provider.publicBucket,
                contentType: 'image/webp'
              });
              await EventCard.updateOne(
                { _id: card._id },
                {
                  $set: {
                    frameImageUrl: newUrl,
                    frameWidth: metrics.frameWidth,
                    frameHeight: metrics.frameHeight,
                    archGeometry: metrics.archGeometry
                  }
                }
              );
            }
          }
        }
      } catch (e) {
        console.warn(`[Warn] Skipped R2 card ${card.slug}:`, e.message);
      }
    }
  }

  // Optimize 6 Dec invitation template on R2 if still large .png
  const tplUrl = ev6Dec?.cardTemplateUrl || ev6Dec?.cardTemplate || '';
  if (ev6Dec && tplUrl.startsWith('http') && !tplUrl.endsWith('.webp')) {
    const res = await fetch(tplUrl);
    if (res.ok) {
      const raw = Buffer.from(await res.arrayBuffer());
      const webpBuf = await optimizeOverlayToWebp(raw, 1080, 1920);
      console.log(`[Program 6Dec R2 Optimize] ${Math.round(raw.length / 1024)} KB -> ${Math.round(webpBuf.length / 1024)} KB`);
      if (isApply && r2Provider.enabled) {
        const newUrl = await r2Provider.upload({
          data: webpBuf,
          folder: 'event-assets',
          filename: 'event_cardTemplate_prog-2026-12-06_opt.webp',
          bucket: r2Provider.publicBucket,
          contentType: 'image/webp'
        });
        await Event.updateOne(
          { _id: ev6Dec._id },
          { $set: { cardTemplate: newUrl, cardTemplateUrl: newUrl } }
        );
        const regRes = await Registration.updateMany(
          { $or: [{ programId: ev6Dec.id }, { programId: ev6Dec.slug }, { inquiryId: /^EK09-/i }] },
          { $set: { invitationHash: null, invitationCardUrl: null, invitationKey: null } }
        );
        console.log(`[Program 6Dec Updated] url=${newUrl} | clearedRegs=${regRes.modifiedCount}`);
      }
    }
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[Fatal]', err);
  try { await mongoose.disconnect(); } catch (_) {}
  process.exit(1);
});
