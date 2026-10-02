const sharp = require('sharp');
const path = require('path');
const p = path.resolve('..', 'frontend', 'public', 'images', 'frames', 'couple_invite_25oct.png');

async function testBox() {
  const { data } = await sharp(p).raw().toBuffer({ resolveWithObject: true });
  const W = 1200;

  let redCount = 0;
  let totalCount = 0;
  for (let y = 450; y <= 485; y++) {
    for (let x = 660; x <= 1040; x++) {
      totalCount++;
      const idx = (y * W + x) * 4;
      const r = data[idx], g = data[idx+1], b = data[idx+2];
      if (r > 120 && g < 60 && b < 60) redCount++;
    }
  }
  console.log(`Box 660..1040, y: 450..485: Red pixels = ${redCount}/${totalCount} (${(redCount/totalCount*100).toFixed(1)}%)`);
}
testBox().catch(console.error);
