const sharp = require('sharp');
const path = require('path');

const framePath = path.resolve(__dirname, '..', '..', 'frontend', 'public', 'images', 'frames', 'couple_invite_25oct.png');
const sampleCouple = path.resolve(__dirname, '..', '..', 'frontend', 'public', 'sample_couple.png');

async function renderFullPreview() {
  const W = 1200;
  const H = 1499;

  const boxX = 750;
  const boxY = 452;
  const boxW = 320;
  const boxH = 36;
  const cx = 910;
  const cy = 470;

  const photoW = 453;
  const photoH = 394;
  
  const maskSvg = Buffer.from(`
    <svg width="${photoW}" height="${photoH}">
      <ellipse cx="${photoW/2}" cy="${photoH/2}" rx="226.5" ry="197" fill="white" />
    </svg>
  `);

  const resizedPhoto = await sharp(sampleCouple)
    .resize(photoW, photoH, { fit: 'cover' })
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const nameSvg = Buffer.from(`
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id="ribbonBoxClip">
          <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="4" />
        </clipPath>
        <filter id="dropShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="1" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.7)"/>
        </filter>
      </defs>
      <g clip-path="url(#ribbonBoxClip)">
        <text x="${cx}" y="${cy}" font-family="'Inter', 'Segoe UI', Arial, sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF" text-anchor="middle" dominant-baseline="central" filter="url(#dropShadow)">
          Shailesh &amp; Reshma Savaliya
        </text>
      </g>
    </svg>
  `);

  const outDest = 'C:/Users/jayne/.gemini/antigravity-ide/brain/6d01e824-936e-436e-8f28-57e05adf6729/card_final_verified_preview.png';

  await sharp({
    create: {
      width: W,
      height: H,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    }
  })
  .composite([
    { input: resizedPhoto, left: 691, top: 38 },
    { input: framePath, left: 0, top: 0 },
    { input: nameSvg, left: 0, top: 0 }
  ])
  .png()
  .toFile(outDest);

  console.log('Saved card_final_verified_preview to:', outDest);
}

renderFullPreview().catch(console.error);
