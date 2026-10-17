import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const stampSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="540" height="250" viewBox="0 0 540 250">
  <defs>
    <filter id="stamp-ink" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <path id="roundTop" d="M 32,110 A 70,70 0 0,1 172,110" fill="none"/>
    <path id="roundBottom" d="M 172,110 A 70,70 0 0,1 32,110" fill="none"/>
  </defs>

  <g transform="rotate(-3 270 125)">
    <!-- Rectangular Landscape Stamp -->
    <g filter="url(#stamp-ink)">
      <rect x="150" y="32" width="360" height="180" rx="8" ry="8" 
            fill="none" stroke="#0f4c81" stroke-width="3.5" opacity="0.92"/>
      <rect x="155" y="37" width="350" height="170" rx="6" ry="6" 
            fill="none" stroke="#0f4c81" stroke-width="1.2" opacity="0.75"/>
      
      <text x="330" y="66" text-anchor="middle" font-family="'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="900" font-size="18" fill="#0f4c81" letter-spacing="1.5">FOR, MANAS LIFE COACH</text>
      <text x="330" y="83" text-anchor="middle" font-family="'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="600" font-size="9.5" fill="#0f4c81" letter-spacing="1">GSTIN: 24AYRPV0463D1Z9</text>
    </g>

    <!-- Signature of Manish Vaghasiya -->
    <g transform="translate(190, 78)">
      <path d="M 25,48 Q 45,5 60,42 Q 72,12 88,40 T 115,35 Q 135,15 155,38 Q 175,25 210,32 Q 235,35 255,30" 
            fill="none" stroke="#0a3258" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.96"/>
      <path d="M 40,55 Q 130,46 250,42" 
            fill="none" stroke="#0a3258" stroke-width="2.2" stroke-linecap="round" opacity="0.9"/>
      <text x="140" y="42" text-anchor="middle" font-family="'Brush Script MT', 'Lucida Handwriting', 'Segoe Script', cursive" font-size="40" font-weight="bold" fill="#0a3258" opacity="0.96" transform="rotate(-6 140 42)">Manish Vaghasiya</text>
    </g>

    <g filter="url(#stamp-ink)">
      <line x1="180" y1="168" x2="480" y2="168" stroke="#0f4c81" stroke-width="1.2" stroke-dasharray="5,3" opacity="0.6"/>
      <text x="330" y="193" text-anchor="middle" font-family="'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="800" font-size="14" fill="#0f4c81" letter-spacing="2">PROPRIETOR</text>
    </g>

    <!-- Circular Official Round Stamp overlapping left side -->
    <g transform="translate(15, 15)" filter="url(#stamp-ink)">
      <!-- Outer double circle -->
      <circle cx="102" cy="110" r="86" fill="none" stroke="#0f4c81" stroke-width="3.5" opacity="0.92"/>
      <circle cx="102" cy="110" r="78" fill="none" stroke="#0f4c81" stroke-width="1.5" opacity="0.88"/>
      <!-- Inner dotted/solid circle -->
      <circle cx="102" cy="110" r="54" fill="none" stroke="#0f4c81" stroke-width="2" stroke-dasharray="3,1" opacity="0.88"/>

      <!-- Curved Text around circle -->
      <text font-family="'Segoe UI', Arial, sans-serif" font-weight="900" font-size="13" fill="#0f4c81" letter-spacing="2.8">
        <textPath href="#roundTop" startOffset="50%" text-anchor="middle">MANAS LIFE COACH</textPath>
      </text>
      <text font-family="'Segoe UI', Arial, sans-serif" font-weight="800" font-size="11.5" fill="#0f4c81" letter-spacing="2.2">
        <textPath href="#roundBottom" startOffset="50%" text-anchor="middle">★ SURAT (GUJARAT) ★</textPath>
      </text>

      <!-- Center text inside round stamp -->
      <text x="102" y="98" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" font-weight="800" font-size="10.5" fill="#0f4c81" letter-spacing="1">GST REGD.</text>
      <line x1="72" y1="104" x2="132" y2="104" stroke="#0f4c81" stroke-width="1.5"/>
      <text x="102" y="120" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" font-weight="900" font-size="13.5" fill="#0f4c81" letter-spacing="1.5">OFFICIAL</text>
      <text x="102" y="134" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" font-weight="800" font-size="10" fill="#0f4c81" letter-spacing="1">SEAL</text>
    </g>
  </g>
</svg>
`;

const scratchDir = 'C:/Users/jayne/.gemini/antigravity-ide/brain/42c442f6-686d-4fdb-8729-22c48497efc0/scratch';
fs.mkdirSync(scratchDir, { recursive: true });

const svgPath = path.join(scratchDir, 'official_stamp.svg');
const pngPath = path.join(scratchDir, 'official_stamp.png');

fs.writeFileSync(svgPath, stampSvg.trim());

sharp(Buffer.from(stampSvg))
  .png()
  .toFile(pngPath)
  .then(() => console.log('Successfully generated stamp PNG:', pngPath))
  .catch(err => console.error('Error generating stamp PNG:', err));
