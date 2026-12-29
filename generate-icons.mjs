// PWA icons ko public/icon.svg (SM logo) se dobara banane ka tool. Normal deploy ke liye zaroori NAHI:
// tayyar icons public/ mein pehle se maujood hain. Logo badalna ho to icon.svg badal kar chalayein:
//   npm i --no-save sharp && node scripts/generate-icons.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const svg = readFileSync(path.join(pub, 'icon.svg'), 'utf8');

const defs = svg.match(/<defs>[\s\S]*?<\/defs>/)[0];
const logo = svg.replace(/^[\s\S]*?<\/defs>/, '').replace(/<rect[^>]*\/>/, '').replace('</svg>', ''); // rings + SM
const CREAM = '#0F1B3F';

// "any": gol kinaron wala icon, transparent kone
const any = svg;
// Full-bleed (koi transparency nahi): logo ko scale kar ke beech mein. scale chhota = maskable safe zone (80% circle) ke andar
const full = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${defs}<rect width="64" height="64" fill="${CREAM}"/><g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${logo}</g></svg>`;

const png = (s, size, file, flatten = false) => {
  let p = sharp(Buffer.from(s), { density: 384 }).resize(size, size);
  if (flatten) p = p.flatten({ background: CREAM });
  return p.png({ compressionLevel: 9 }).toFile(path.join(pub, file));
};

await png(any, 192, 'icon-192.png');
await png(any, 512, 'icon-512.png');
await png(full(0.8), 192, 'icon-maskable-192.png', true);   // Android adaptive icon
await png(full(0.8), 512, 'icon-maskable-512.png', true);
await png(full(0.9), 180, 'apple-touch-icon.png', true);    // iPhone/iPad (iOS khud gol kone lagata hai)
await png(any, 32, 'favicon-32.png');

// favicon.ico (PNG-based ICO, 48x48)
const ico48 = await sharp(Buffer.from(any), { density: 384 }).resize(48, 48).png().toBuffer();
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);       // ICONDIR
head[6] = 48; head[7] = 48; head[8] = 0; head[9] = 0;                                 // width, height, colors, reserved
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);                                // planes, bpp
head.writeUInt32LE(ico48.length, 14); head.writeUInt32LE(22, 18);                     // size, offset
writeFileSync(path.join(pub, 'favicon.ico'), Buffer.concat([head, ico48]));
console.log('Icons generate ho gaye.');
