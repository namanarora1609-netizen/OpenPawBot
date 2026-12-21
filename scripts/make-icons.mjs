// Generates the original OpenPawBot app icon (paw print on a dark tile).
// SVG -> PNG via sharp, then a real multi-size .ico via png-to-ico.
// Run: node scripts/make-icons.mjs
import sharp from 'sharp';
import pngToIco from 'png-to-ico';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'build');
const iconsDir = path.join(outDir, 'icons');
fs.mkdirSync(iconsDir, { recursive: true });

// Original artwork: paw print geometry (from the repo's own PawLogo, drawn
// for this project) on a dark rounded tile with a soft "online" accent dot.
const SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#191b1e"/>
      <stop offset="1" stop-color="#0b0c0d"/>
    </linearGradient>
    <linearGradient id="paw" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f7f8f9"/>
      <stop offset="1" stop-color="#aeb3b9"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="220" fill="url(#bg)"/>
  <rect width="1024" height="1024" rx="220" fill="none" stroke="#2c2f33" stroke-width="6"/>
  <g transform="translate(201 130) scale(26)" fill="url(#paw)">
    <ellipse cx="7" cy="7.6" rx="2.1" ry="2.7"/>
    <ellipse cx="12" cy="6" rx="2.1" ry="2.9"/>
    <ellipse cx="17" cy="7.6" rx="2.1" ry="2.7"/>
    <ellipse cx="19.6" cy="12.2" rx="1.9" ry="2.4"/>
    <ellipse cx="4.4" cy="12.2" rx="1.9" ry="2.4"/>
    <path d="M12 11c3.2 0 5.6 2.3 5.6 5 0 2-1.5 3.4-3.4 3.4-1 0-1.6-.3-2.2-.3s-1.2.3-2.2.3c-1.9 0-3.4-1.4-3.4-3.4 0-2.7 2.4-5 5.6-5z"/>
  </g>
  <circle cx="775" cy="790" r="58" fill="#0e0f10"/>
  <circle cx="775" cy="790" r="44" fill="#3ddc84"/>
</svg>
`;

const png = await sharp(Buffer.from(SVG)).png().toBuffer();
fs.writeFileSync(path.join(outDir, 'icon.png'), png);

// sized PNGs (mac/linux conversions + the .ico)
for (const size of [512, 256, 128, 64, 48, 32, 16]) {
  await sharp(png).resize(size, size).png().toFile(path.join(iconsDir, `${size}x${size}.png`));
}

// real multi-resolution .ico for the Windows installer
const ico = await pngToIco([256, 64, 48, 32, 16].map((s) => path.join(iconsDir, `${s}x${s}.png`)));
fs.writeFileSync(path.join(outDir, 'icon.ico'), ico);

console.log('icons written to build/icon.png, build/icon.ico, build/icons/');
