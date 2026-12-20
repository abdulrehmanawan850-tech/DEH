// Builds every generated image: logo, favicons, app icons, fonts copy.
// Run: cd tools && npm install && node build-assets.js
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const { markSvg } = require('./lib/brand');
const seed = require('../db/courses-seed');
const PUB = path.join(__dirname, '../public'), A = path.join(PUB, 'assets'), C = path.join(A, 'courses');
for (const d of [A, C, path.join(PUB, 'fonts')]) fs.mkdirSync(d, { recursive: true });

(async () => {
  // fonts (self-hosted; no Google Fonts request)
  const F = p => path.join(__dirname, 'node_modules/@fontsource-variable', p);
  fs.copyFileSync(F('inter/files/inter-latin-wght-normal.woff2'), path.join(PUB, 'fonts/inter-latin.woff2'));

  // logo + favicon
  fs.writeFileSync(path.join(A, 'logo.svg'), markSvg({ id: 'deh' }));
  fs.writeFileSync(path.join(PUB, 'favicon.svg'), markSvg({ id: 'dehf', radius: 14 }));
  const png = (svg, size, file) => sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toFile(path.join(A, file));
  await png(markSvg({ id: 'a' }), 32, 'favicon-32.png');
  await png(markSvg({ id: 'b' }), 192, 'icon-192.png');
  await png(markSvg({ id: 'c' }), 512, 'icon-512.png');
  await png(markSvg({ id: 'd', radius: 0 }), 180, 'apple-touch-icon.png'); // iOS rounds corners itself
  // maskable icon: full-bleed gradient, glyph kept inside the central safe zone
  const mask = markSvg({ id: 'e', radius: 0, glyphScale: .78 });
  await png(mask, 512, 'icon-maskable-512.png');

  // Course thumbnails are real Pexels photos now: run `node build-photos.js`. The old generated-art code was removed.
  const cats = Object.fromEntries(seed.map(c => [c[0], c[2]]));
  // contact sheet for visual review (not shipped)
  const tiles = await Promise.all(Object.keys(cats).map(async (s, i) => ({ input: await sharp(path.join(C, s + '-320.webp')).toBuffer(), left: (i % 6) * 324, top: Math.floor(i / 6) * 204 })));
  await sharp({ create: { width: 6 * 324, height: 4 * 204, channels: 3, background: '#111' } }).composite(tiles).png().toFile('/tmp/contact-sheet.png');
})().catch(e => { console.error(e); process.exit(1); });
