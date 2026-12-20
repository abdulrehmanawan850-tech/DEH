// Creates tables and seeds the 24 courses (only if the courses table is empty).
// Safe to re-run. To add verified direct links to existing rows, see scripts/apply-verified-links.js.
const fs = require('fs'), path = require('path'), pool = require('./pool');
const yt = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
const C = require('./courses-seed');
(async () => {
  await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  const { rows } = await pool.query('SELECT COUNT(*)::int n FROM courses');
  if (rows[0].n === 0) {
    for (const [i, c] of C.entries()) {
      await pool.query(
        `INSERT INTO courses (slug,title,category,level,description,url,image,sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [c[0], c[1], c[2], c[3], c[4], yt(c[1] + ' full course for beginners'), `/assets/courses/${c[0]}.jpg`, i + 1]);
    }
    console.log('Seeded 24 courses.');
  } else console.log('Courses already exist, skipped seeding.');
  console.log('Database ready.');
  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
