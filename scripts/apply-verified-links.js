// Usage: node scripts/apply-verified-links.js
// Updates ONLY rows that still hold the default YouTube search link, so links you edited in /admin are never overwritten.
require('dotenv').config();
const pool = require('../db/pool'), V = require('../db/verified-links');
(async () => {
  let n = 0;
  for (const [slug, v] of Object.entries(V)) {
    const r = await pool.query(
      `UPDATE courses SET url=$2, provider=$3, verified=TRUE, level=COALESCE($4, level)
       WHERE slug=$1 AND url LIKE 'https://www.youtube.com/results?%'`, [slug, v.url, v.provider, v.level || null]);
    n += r.rowCount;
  }
  console.log(`Updated ${n} course(s) with verified links.`);
  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
