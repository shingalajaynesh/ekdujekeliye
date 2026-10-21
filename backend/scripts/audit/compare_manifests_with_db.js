import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { execSync } from 'child_process';
import { env } from '../../src/config/env.js';

// Read CSVs from the 3 zips
const psScript = `
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zips = @{
  'forever_love' = 'C:\\Users\\jayne\\Downloads\\Ek_Duje_Ke_Liye_-_World_Record_Couple_Seminar_PAID_zone_forever_love_framed_photos.zip';
  'beloved' = 'C:\\Users\\jayne\\Downloads\\Ek_Duje_Ke_Liye_-_World_Record_Couple_Seminar_PAID_zone_beloved_framed_photos.zip';
  'pure_love' = 'C:\\Users\\jayne\\Downloads\\Ek_Duje_Ke_Liye_-_World_Record_Couple_Seminar_PAID_zone_pure_love_framed_photos.zip'
}
$result = @{}
foreach ($k in $zips.Keys) {
  $f = $zips[$k]
  $zip = [System.IO.Compression.ZipFile]::OpenRead($f)
  $manifest = $zip.Entries | Where-Object { $_.Name -like '*.csv' } | Select-Object -First 1
  $pngs = @($zip.Entries | Where-Object { $_.Name -like '*.png' } | ForEach-Object { $_.Name })
  $stream = $manifest.Open()
  $reader = New-Object System.IO.StreamReader($stream)
  $csvText = $reader.ReadToEnd()
  $reader.Close()
  $stream.Close()
  $zip.Dispose()
  $result[$k] = @{
    'csvText' = $csvText;
    'pngs' = $pngs
  }
}
$result | ConvertTo-Json -Depth 5
`;

fs.writeFileSync('scripts/scratch_extract_manifests.ps1', psScript);
const manifestsJsonRaw = execSync('powershell -ExecutionPolicy Bypass -File scripts/scratch_extract_manifests.ps1', { maxBuffer: 50 * 1024 * 1024 }).toString();
fs.unlinkSync('scripts/scratch_extract_manifests.ps1');

const zipData = JSON.parse(manifestsJsonRaw);

function parseCsv(csvText) {
  const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length <= 1) return [];
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const match = lines[i].match(/^"([^"]*)","([^"]*)","(.*)"$/);
    if (match) {
      rows.push({
        file: match[1],
        inquiryId: match[2],
        name: match[3]
      });
    } else {
      const parts = lines[i].split(',').map(s => s.replace(/^"|"$/g, ''));
      rows.push({
        file: parts[0] || '',
        inquiryId: parts[1] || '',
        name: parts[2] || ''
      });
    }
  }
  return rows;
}

const parsedManifests = {
  forever_love: {
    rows: parseCsv(zipData.forever_love.csvText),
    pngs: zipData.forever_love.pngs
  },
  beloved: {
    rows: parseCsv(zipData.beloved.csvText),
    pngs: zipData.beloved.pngs
  },
  pure_love: {
    rows: parseCsv(zipData.pure_love.csvText),
    pngs: zipData.pure_love.pngs
  }
};

async function runAudit() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  
  // Use the dedicated Oct 25 production database: ekdujekeliye_oct25
  const oct25Conn = mongoose.connection.useDb('ekdujekeliye_oct25');
  const col = oct25Conn.collection('submission');

  const allSubmissions = await col.find({}).toArray();
  console.log(`\n======================================================`);
  console.log(`Total submissions in ekdujekeliye_oct25: ${allSubmissions.length}`);
  console.log(`======================================================`);

  // Helper for tier normalization matching canvasUtils.ts
  function normalizeTier(sub) {
    const combined = `${sub.zoneId || ''} ${sub.zoneName || ''}`.toLowerCase();
    if (combined.includes('forever')) return 'zone-forever-love';
    if (combined.includes('beloved')) return 'zone-beloved';
    if (combined.includes('pure')) return 'zone-pure-love';
    if (combined.includes('warm')) return 'zone-warm-hug';
    if (combined.includes('heartbeat') || combined.includes('હાર્ટબીટ')) return 'zone-heartbeat';
    if (sub.zoneId) return sub.zoneId.trim().toLowerCase();
    if (sub.zoneName) return sub.zoneName.trim().toLowerCase().replace(/\s+/g, '-');
    return 'general';
  }

  // Check all zones in this DB
  const tierSummary = {};
  for (const s of allSubmissions) {
    const t = normalizeTier(s);
    tierSummary[t] = (tierSummary[t] || 0) + 1;
  }
  console.log('Tier distribution in DB:', tierSummary);

  const tiers = [
    { key: 'zone-forever-love', zipKey: 'forever_love', label: 'Forever Love' },
    { key: 'zone-beloved', zipKey: 'beloved', label: 'Beloved' },
    { key: 'zone-pure-love', zipKey: 'pure_love', label: 'Pure Love' }
  ];

  for (const tier of tiers) {
    console.log(`\n------------------------------------------------------`);
    console.log(`TIER: ${tier.label} (${tier.key})`);
    console.log(`------------------------------------------------------`);

    const inTier = allSubmissions.filter(s => normalizeTier(s) === tier.key);
    console.log(`Total in DB: ${inTier.length}`);

    const paid = inTier.filter(s => s.status === 'approved' || s?.payment?.status === 'captured');
    const pending = inTier.filter(s => s.status !== 'approved' && s?.payment?.status !== 'captured');
    console.log(`  Paid: ${paid.length}`);
    console.log(`  Pending: ${pending.length}`);

    const paidWithPhoto = paid.filter(s => Boolean(s.couplePhoto));
    const paidWithoutPhoto = paid.filter(s => !s.couplePhoto);
    console.log(`  Paid WITH couplePhoto: ${paidWithPhoto.length}`);
    console.log(`  Paid WITHOUT couplePhoto: ${paidWithoutPhoto.length}`);

    // frameExportStatus breakdown for paidWithPhoto
    const withPhotoExported = paidWithPhoto.filter(s => s.frameExportStatus === 'EXPORTED');
    const withPhotoModified = paidWithPhoto.filter(s => s.frameExportStatus === 'MODIFIED');
    const withPhotoUnprinted = paidWithPhoto.filter(s => !s.frameExportStatus || s.frameExportStatus === 'NOT_EXPORTED');

    console.log(`  Paid WITH Photo status breakdown:`);
    console.log(`    EXPORTED: ${withPhotoExported.length}`);
    console.log(`    MODIFIED: ${withPhotoModified.length}`);
    console.log(`    UNPRINTED (NOT_EXPORTED / undefined): ${withPhotoUnprinted.length}`);

    // frameExportStatus breakdown for paid (regardless of photo)
    const paidExported = paid.filter(s => s.frameExportStatus === 'EXPORTED');
    const paidModified = paid.filter(s => s.frameExportStatus === 'MODIFIED');
    const paidUnprinted = paid.filter(s => !s.frameExportStatus || s.frameExportStatus === 'NOT_EXPORTED');
    console.log(`  All Paid (with or without photo) status breakdown:`);
    console.log(`    EXPORTED: ${paidExported.length}`);
    console.log(`    MODIFIED: ${paidModified.length}`);
    console.log(`    UNPRINTED: ${paidUnprinted.length}`);

    // Compare with Zip Manifest
    const manifestRows = parsedManifests[tier.zipKey].rows;
    const manifestPngs = parsedManifests[tier.zipKey].pngs;
    const manifestIdSet = new Set(manifestRows.map(r => r.inquiryId));
    console.log(`  ZIP Archive stats:`);
    console.log(`    CSV manifest row count: ${manifestRows.length}`);
    console.log(`    PNG image count: ${manifestPngs.length}`);

    // Check if any PNG is missing from CSV or vice versa
    const pngInquiryIds = new Set(manifestPngs.map(p => p.split('_')[0]));
    const rowsNotInPngs = manifestRows.filter(r => !pngInquiryIds.has(r.inquiryId));
    if (rowsNotInPngs.length > 0) {
      console.log(`    WARNING: Manifest rows without corresponding PNG: ${rowsNotInPngs.length}`, rowsNotInPngs.map(r => r.inquiryId));
    }

    // In DB vs in Manifest
    const inDbNotInManifest = paidWithPhoto.filter(s => !manifestIdSet.has(s.inquiryId));
    console.log(`  Paid WITH Photo in DB but NOT in Manifest: ${inDbNotInManifest.length}`);
    if (inDbNotInManifest.length > 0) {
      console.log(`    IDs:`, inDbNotInManifest.map(s => `${s.inquiryId} (status: ${s.frameExportStatus || 'NOT_EXPORTED'})`));
    }

    const inManifestNotInPaidWithPhoto = manifestRows.filter(r => !paidWithPhoto.some(s => s.inquiryId === r.inquiryId));
    if (inManifestNotInPaidWithPhoto.length > 0) {
      console.log(`    WARNING: In Manifest but not in Paid with Photo: ${inManifestNotInPaidWithPhoto.length}`, inManifestNotInPaidWithPhoto.map(r => r.inquiryId));
    }

    // Status in DB for items in manifest
    const manifestInDb = inTier.filter(s => manifestIdSet.has(s.inquiryId));
    const mExported = manifestInDb.filter(s => s.frameExportStatus === 'EXPORTED').length;
    const mModified = manifestInDb.filter(s => s.frameExportStatus === 'MODIFIED').length;
    const mUnprinted = manifestInDb.filter(s => !s.frameExportStatus || s.frameExportStatus === 'NOT_EXPORTED').length;
    console.log(`  Current DB frameExportStatus for the items in Manifest:`);
    console.log(`    EXPORTED: ${mExported}`);
    console.log(`    MODIFIED: ${mModified}`);
    console.log(`    UNPRINTED: ${mUnprinted}`);
  }

  await mongoose.disconnect();
}

runAudit().catch(console.error);
