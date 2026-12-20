// Downloads each course photo from Pexels and writes public/assets/courses/<slug>.jpg + -320/-480/-640.webp (640x400 crop).
// Usage: node build-photos.js   (needs network access to images.pexels.com)
const sharp = require('sharp'), fs = require('fs'), path = require('path');
const C = require('./photo-credits'), OUT = path.resolve(__dirname, '../public/assets/courses');
(async () => {
  let ok = 0;
  for (const [slug, c] of Object.entries(C)) {
    const url = `https://images.pexels.com/photos/${c.id}/${c.file || 'pexels-photo-' + c.id + '.jpeg'}?auto=compress&cs=tinysrgb&w=1600`;
    const r = await fetch(url); if (!r.ok) { console.error('FAILED', slug, r.status); continue; }
    const src = Buffer.from(await r.arrayBuffer());
    const base = sharp(src).rotate().resize(640, 400, { fit: 'cover', position: 'attention' });
    await base.clone().jpeg({ quality: 78, mozjpeg: true }).toFile(path.join(OUT, slug + '.jpg'));
    for (const w of [320, 480, 640]) await sharp(src).rotate().resize(w, Math.round(w * 0.625), { fit: 'cover', position: 'attention' }).webp({ quality: 74 }).toFile(path.join(OUT, `${slug}-${w}.webp`));
    ok++;
  }
  console.log(`built ${ok}/${Object.keys(C).length} photo thumbnails`);
})();
