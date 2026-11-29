const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

function createIcon(size, isMaskable = false) {
  const png = new PNG({ width: size, height: size });
  const center = size / 2;
  const radius = size / 2;
  const safePadding = isMaskable ? size * 0.18 : size * 0.08;

  // Colors
  const bgGradTop = [95, 37, 159];     // #5F259F (PhonePe Purple)
  const bgGradBottom = [67, 24, 115];  // #431873
  const white = [255, 255, 255];
  const gold = [245, 166, 35];         // Indian rupee gold/amber
  const goldDark = [224, 142, 10];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const t = y / size;
      const r = Math.round(bgGradTop[0] * (1 - t) + bgGradBottom[0] * t);
      const g = Math.round(bgGradTop[1] * (1 - t) + bgGradBottom[1] * t);
      const b = Math.round(bgGradTop[2] * (1 - t) + bgGradBottom[2] * t);

      if (isMaskable) {
        // Maskable fills the full canvas
        png.data[idx] = r;
        png.data[idx + 1] = g;
        png.data[idx + 2] = b;
        png.data[idx + 3] = 255;
      } else {
        // Rounded squircle / smooth rounded corner
        const cornerRadius = size * 0.22;
        const dx = Math.abs(x - center) - (center - cornerRadius);
        const dy = Math.abs(y - center) - (center - cornerRadius);
        let dist = 0;
        if (dx > 0 && dy > 0) {
          dist = Math.sqrt(dx * dx + dy * dy) - cornerRadius;
        } else if (dx > 0) {
          dist = dx - cornerRadius;
        } else if (dy > 0) {
          dist = dy - cornerRadius;
        } else {
          dist = -1;
        }

        if (dist <= 0) {
          png.data[idx] = r;
          png.data[idx + 1] = g;
          png.data[idx + 2] = b;
          png.data[idx + 3] = 255;
        } else if (dist < 1.5) {
          const alpha = Math.max(0, Math.min(255, Math.round((1.5 - dist) / 1.5 * 255)));
          png.data[idx] = r;
          png.data[idx + 1] = g;
          png.data[idx + 2] = b;
          png.data[idx + 3] = alpha;
        } else {
          png.data[idx + 3] = 0;
        }
      }
    }
  }

  // Draw House Icon and Rupee Coin inside safe area
  // Calculate bounding box for house
  const houseW = size * (isMaskable ? 0.44 : 0.50);
  const houseH = houseW * 0.95;
  const houseX = center - houseW / 2;
  const houseY = center - houseH / 2 - size * 0.03;

  // Draw House Roof (triangle) and Body (rect)
  const roofApexX = center;
  const roofApexY = houseY;
  const roofLeftX = houseX;
  const roofRightX = houseX + houseW;
  const roofBaseY = houseY + houseH * 0.48;
  const wallLeftX = houseX + houseW * 0.12;
  const wallRightX = houseX + houseW * 0.88;
  const wallBottomY = houseY + houseH;

  const strokeW = Math.max(3, Math.round(size * 0.045));

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      if (png.data[idx + 3] === 0) continue;

      let isRoofStroke = false;
      let isWallStroke = false;

      // Roof triangle edges:
      // Left slope: line from (roofApexX, roofApexY) to (roofLeftX, roofBaseY)
      // Right slope: line from (roofApexX, roofApexY) to (roofRightX, roofBaseY)
      if (y >= roofApexY - strokeW && y <= roofBaseY + strokeW) {
        // Distance to left segment
        const tLeft = (y - roofApexY) / (roofBaseY - roofApexY);
        if (tLeft >= 0 && tLeft <= 1) {
          const expectedX = roofApexX + (roofLeftX - roofApexX) * tLeft;
          if (Math.abs(x - expectedX) <= strokeW / 2 + 0.5) isRoofStroke = true;
        }
        // Distance to right segment
        const tRight = (y - roofApexY) / (roofBaseY - roofApexY);
        if (tRight >= 0 && tRight <= 1) {
          const expectedX = roofApexX + (roofRightX - roofApexX) * tRight;
          if (Math.abs(x - expectedX) <= strokeW / 2 + 0.5) isRoofStroke = true;
        }
      }

      // Wall strokes
      if (y >= roofBaseY && y <= wallBottomY) {
        if (Math.abs(x - wallLeftX) <= strokeW / 2 + 0.5) isWallStroke = true;
        if (Math.abs(x - wallRightX) <= strokeW / 2 + 0.5) isWallStroke = true;
      }
      if (Math.abs(y - wallBottomY) <= strokeW / 2 + 0.5 && x >= wallLeftX && x <= wallRightX) {
        isWallStroke = true;
      }

      // Door in center
      const doorW = houseW * 0.24;
      const doorH = houseH * 0.32;
      const doorX = center - doorW / 2;
      const doorY = wallBottomY - doorH;
      if (x >= doorX && x <= doorX + doorW && y >= doorY && y <= wallBottomY) {
        if (Math.abs(x - doorX) <= strokeW / 2 || Math.abs(x - (doorX + doorW)) <= strokeW / 2 || Math.abs(y - doorY) <= strokeW / 2) {
          isWallStroke = true;
        }
      }

      // Chimney
      const chX = houseX + houseW * 0.72;
      const chW = houseW * 0.12;
      const chTopY = houseY + houseH * 0.12;
      const chBottomY = houseY + houseH * 0.36;
      if (x >= chX && x <= chX + chW && y >= chTopY && y <= chBottomY) {
        if (y < houseY + houseH * 0.30) {
          isRoofStroke = true;
        }
      }

      if (isRoofStroke || isWallStroke) {
        png.data[idx] = white[0];
        png.data[idx + 1] = white[1];
        png.data[idx + 2] = white[2];
        png.data[idx + 3] = 255;
      }
    }
  }

  // Draw Rupee Coin Badge at bottom right of the house
  const coinRadius = size * (isMaskable ? 0.14 : 0.15);
  const coinCenterX = center + houseW * 0.34;
  const coinCenterY = center + houseH * 0.28;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - coinCenterX;
      const dy = y - coinCenterY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Outer border / shadow
      if (dist <= coinRadius + 3 && dist > coinRadius + 1.5) {
        png.data[idx] = bgGradBottom[0];
        png.data[idx + 1] = bgGradBottom[1];
        png.data[idx + 2] = bgGradBottom[2];
        png.data[idx + 3] = 255;
      } else if (dist <= coinRadius + 1.5 && dist > coinRadius) {
        png.data[idx] = 255;
        png.data[idx + 1] = 255;
        png.data[idx + 2] = 255;
        png.data[idx + 3] = 255;
      } else if (dist <= coinRadius) {
        // Gold gradient fill
        const ct = (dy + coinRadius) / (2 * coinRadius);
        const cr = Math.round(gold[0] * (1 - ct) + goldDark[0] * ct);
        const cg = Math.round(gold[1] * (1 - ct) + goldDark[1] * ct);
        const cb = Math.round(gold[2] * (1 - ct) + goldDark[2] * ct);
        png.data[idx] = cr;
        png.data[idx + 1] = cg;
        png.data[idx + 2] = cb;
        png.data[idx + 3] = 255;

        // Draw rupee symbol lines inside coin
        const rW = coinRadius * 0.9;
        const rTopBarY1 = coinCenterY - coinRadius * 0.42;
        const rTopBarY2 = coinCenterY - coinRadius * 0.18;
        const rBarW = coinRadius * 0.7;
        const rLeftX = coinCenterX - coinRadius * 0.35;
        const rStroke = Math.max(2, Math.round(coinRadius * 0.14));

        // Horizontal bar 1
        if (Math.abs(y - rTopBarY1) <= rStroke / 2 && x >= rLeftX && x <= rLeftX + rBarW) {
          setWhite(png.data, idx);
        }
        // Horizontal bar 2
        if (Math.abs(y - rTopBarY2) <= rStroke / 2 && x >= rLeftX && x <= rLeftX + rBarW * 0.9) {
          setWhite(png.data, idx);
        }
        // Vertical stem
        if (x >= rLeftX && x <= rLeftX + rStroke && y >= rTopBarY1 && y <= coinCenterY + coinRadius * 0.15) {
          setWhite(png.data, idx);
        }
        // Half-circle arc
        const arcCenterY = (rTopBarY1 + coinCenterY) / 2;
        const arcRadius = coinRadius * 0.28;
        if (x >= rLeftX + rStroke / 2 && y >= rTopBarY1 && y <= coinCenterY + coinRadius * 0.05) {
          const adx = x - (rLeftX + rStroke / 2);
          const ady = y - arcCenterY;
          const aDist = Math.sqrt(adx * adx + ady * ady);
          if (Math.abs(aDist - arcRadius) <= rStroke / 2) {
            setWhite(png.data, idx);
          }
        }
        // Diagonal leg: from (rLeftX + rStroke, coinCenterY + coinRadius * 0.02) to (coinCenterX + coinRadius * 0.35, coinCenterY + coinRadius * 0.55)
        const legStartX = rLeftX + rStroke;
        const legStartY = coinCenterY + coinRadius * 0.02;
        const legEndX = coinCenterX + coinRadius * 0.35;
        const legEndY = coinCenterY + coinRadius * 0.55;
        if (y >= legStartY && y <= legEndY) {
          const lt = (y - legStartY) / (legEndY - legStartY);
          const expX = legStartX + (legEndX - legStartX) * lt;
          if (Math.abs(x - expX) <= rStroke / 2 + 0.5) {
            setWhite(png.data, idx);
          }
        }
      }
    }
  }

  return png;
}

function setWhite(data, idx) {
  data[idx] = 255;
  data[idx + 1] = 255;
  data[idx + 2] = 255;
  data[idx + 3] = 255;
}

const outDir = path.join(__dirname, '..', 'client', 'public', 'icons');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { size: 192, maskable: false, file: 'icon-192.png' },
  { size: 512, maskable: false, file: 'icon-512.png' },
  { size: 192, maskable: true, file: 'icon-maskable-192.png' },
  { size: 512, maskable: true, file: 'icon-maskable-512.png' },
];

targets.forEach(t => {
  const icon = createIcon(t.size, t.maskable);
  const filePath = path.join(outDir, t.file);
  const buffer = PNG.sync.write(icon);
  fs.writeFileSync(filePath, buffer);
  console.log('Generated:', t.file, `(${t.size}x${t.size})`, buffer.length, 'bytes');
});

// Also create favicon.png (48x48) in client/public/
const fav = createIcon(48, false);
fs.writeFileSync(path.join(__dirname, '..', 'client', 'public', 'favicon.png'), PNG.sync.write(fav));
console.log('Generated: favicon.png (48x48)');
