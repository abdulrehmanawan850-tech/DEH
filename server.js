require('dotenv').config();
const express = require('express'), compression = require('compression'), crypto = require('crypto'), path = require('path');
const pool = require('./db/pool');
const app = express();
const { ADMIN_USER = 'admin', ADMIN_PASSWORD, SESSION_SECRET } = process.env;
if (!ADMIN_PASSWORD || !SESSION_SECRET) { console.error('Set ADMIN_PASSWORD and SESSION_SECRET.'); process.exit(1); }
app.set('trust proxy', 1); app.disable('x-powered-by');
app.use(compression());
app.use(express.json({ limit: '50kb' }));
// Keep this string identical to the Content-Security-Policy in vercel.json (tests/security.test.js checks it).
// No 'unsafe-inline': all CSS and JS are external files, and fonts are self-hosted.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; frame-src https://www.youtube-nocookie.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Content-Security-Policy': CSP, 'Cross-Origin-Opener-Policy': 'same-origin' });
  if (req.path.startsWith('/api/admin')) res.set('Cache-Control', 'no-store');
  if (req.path.startsWith('/api/admin') || req.path.startsWith('/admin')) res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});
// Cache rules. Thumbnails keep their file names, so they get a week plus background revalidation, not "immutable".
const FOREVER = 'public, max-age=31536000, immutable';
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  setHeaders(res, file) {
    const f = file.split(path.sep).join('/');
    if (f.includes('/public/fonts/')) res.set('Cache-Control', FOREVER);
    else if (f.includes('/public/assets/')) res.set('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    else if (/\.(css|js|json|svg|webmanifest|xml|txt)$/.test(f)) res.set('Cache-Control', 'public, max-age=3600, must-revalidate');
    else res.set('Cache-Control', 'public, max-age=0, must-revalidate');
  }
}));

// ---- auth: signed, expiring, httpOnly cookie ----
const sign = v => crypto.createHmac('sha256', SESSION_SECRET).update(v).digest('hex');
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const cookie = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(c => c[0]));
const isAdmin = req => { const [exp, sig] = (cookie(req).deh_admin || '').split('.'); return exp && sig && Date.now() < +exp && safeEq(sig, sign(exp)); };
app.param('id', (req, res, next, id) => /^\d{1,9}$/.test(id) ? next() : res.status(400).json({ error: 'Invalid id' }));
const requireAdmin = (req, res, next) => isAdmin(req) ? next() : res.status(401).json({ error: 'Not signed in' });
const SECURE = process.env.NODE_ENV === 'production' ? '; Secure' : '';
const hits = new Map(); // simple in-memory rate limit
const limit = (max, ms) => (req, res, next) => {
  const k = req.ip + req.path, now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms);
  if (a.length >= max) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
  a.push(now); hits.set(k, a); if (hits.size > 5000) for (const [key, v] of hits) if (!v.some(t => now - t < ms)) hits.delete(key); next();
};
// CSRF defence in depth (the cookie is already SameSite=Strict): refuse state-changing admin requests that a
// browser says came from another site. Requests with no Origin (curl, tests, same-site tools) are allowed.
app.use('/api/admin', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const site = req.get('sec-fetch-site');
  if (site && !['same-origin', 'none'].includes(site)) return res.status(403).json({ error: 'Cross-site request blocked' });
  const origin = req.get('origin');
  if (origin) { let ok = false; try { ok = new URL(origin).host === (req.get('x-forwarded-host') || req.get('host')); } catch { ok = false; } if (!ok) return res.status(403).json({ error: 'Cross-site request blocked' }); }
  next();
});
const str = (v, max) => String(v ?? '').trim().slice(0, max);

app.post('/api/admin/login', limit(8, 15 * 60e3), (req, res) => {
  const { username, password } = req.body || {};
  if (!safeEq(username ?? '', ADMIN_USER) || !safeEq(password ?? '', ADMIN_PASSWORD)) return res.status(401).json({ error: 'Wrong username or password' });
  const exp = String(Date.now() + 8 * 3600e3);
  res.set('Set-Cookie', `deh_admin=${exp}.${sign(exp)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${SECURE}`);
  res.json({ ok: true });
});
app.post('/api/admin/logout', (req, res) => { res.set('Set-Cookie', `deh_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${SECURE}`); res.json({ ok: true }); });
app.get('/api/admin/me', (req, res) => res.json({ admin: isAdmin(req) }));

// ---- public API ----
app.get('/api/courses', async (req, res, next) => {
  try { res.json((await pool.query('SELECT id,slug,title,category,provider,level,language,description,url,image,verified,(SELECT COUNT(*)::int FROM lessons l WHERE l.course_id=courses.id) AS lesson_count FROM courses WHERE published ORDER BY sort_order,id')).rows); } catch (e) { next(e); }
});
app.get('/api/courses/:slug', async (req, res, next) => {
  try {
    const c = (await pool.query('SELECT id,slug,title,description FROM courses WHERE slug=$1 AND published', [req.params.slug])).rows[0];
    if (!c) return res.status(404).json({ error: 'Not found' });
    c.lessons = (await pool.query('SELECT title,video_id FROM lessons WHERE course_id=$1 ORDER BY position,id', [c.id])).rows;
    res.json(c);
  } catch (e) { next(e); }
});
app.post('/api/contact', limit(5, 3600e3), async (req, res, next) => {
  if (str(req.body.website, 200)) return res.json({ ok: true }); // honeypot: a hidden field only bots fill in; pretend success, store nothing
  const name = str(req.body.name, 100), email = str(req.body.email, 150), message = str(req.body.message, 2000);
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || message.length < 5) return res.status(400).json({ error: 'Please fill in your name, a valid email and a message.' });
  try { await pool.query('INSERT INTO messages (name,email,message) VALUES ($1,$2,$3)', [name, email, message]); res.json({ ok: true }); } catch (e) { next(e); }
});
const SURVEY = ['education_level', 'has_computer', 'wants_to_learn', 'took_online_course', 'knows_suspicious_link', 'knows_otp_risk', 'biggest_challenge', 'would_recommend'];
app.post('/api/survey', limit(5, 3600e3), async (req, res, next) => {
  if (str(req.body.website, 200)) return res.json({ ok: true }); // honeypot (see contact)
  const v = SURVEY.map(k => str(req.body[k], 500));
  if (v.slice(0, 3).some(x => !x)) return res.status(400).json({ error: 'Please answer the first three questions.' });
  try { await pool.query(`INSERT INTO survey_responses (${SURVEY.join(',')}) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, v); res.json({ ok: true }); } catch (e) { next(e); }
});

// ---- admin API ----
const F = ['slug', 'title', 'category', 'provider', 'level', 'language', 'description', 'url', 'image'];
const courseVals = b => [...F.map(k => str(b[k], k === 'description' ? 600 : 300)), !!b.verified, b.published !== false, parseInt(b.sort_order) || 0];
const okUrl = u => !u || /^https?:\/\//i.test(u);
app.get('/api/admin/courses', requireAdmin, async (req, res, next) => { try { res.json((await pool.query('SELECT courses.*,(SELECT COUNT(*)::int FROM lessons l WHERE l.course_id=courses.id) AS lesson_count FROM courses ORDER BY sort_order,id')).rows); } catch (e) { next(e); } });
app.post('/api/admin/courses', requireAdmin, async (req, res, next) => {
  const v = courseVals(req.body);
  if (!v[0] || !v[1] || !v[2] || !okUrl(v[7])) return res.status(400).json({ error: 'Slug, title and category are required; link must start with http(s)://' });
  try { res.json((await pool.query(`INSERT INTO courses (${F.join(',')},verified,published,sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`, v)).rows[0]); } catch (e) { next(e); }
});
app.put('/api/admin/courses/:id', requireAdmin, async (req, res, next) => {
  const v = courseVals(req.body);
  if (!v[0] || !v[1] || !v[2] || !okUrl(v[7])) return res.status(400).json({ error: 'Slug, title and category are required; link must start with http(s)://' });
  try {
    const row = (await pool.query(`UPDATE courses SET ${[...F, 'verified', 'published', 'sort_order'].map((k, i) => `${k}=$${i + 1}`).join(',')} WHERE id=$13 RETURNING *`, [...v, req.params.id])).rows[0];
    if (!row) return res.status(404).json({ error: 'Course not found' });
    res.json(row);
  } catch (e) { next(e); }
});
app.delete('/api/admin/courses/:id', requireAdmin, async (req, res, next) => { try { await pool.query('DELETE FROM courses WHERE id=$1', [req.params.id]); res.json({ ok: true }); } catch (e) { next(e); } });
// lessons (YouTube videos)
const ytId = u => { u = String(u || '').trim(); const m = u.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)([\w-]{11})/); return m ? m[1] : /^[\w-]{11}$/.test(u) ? u : null; };
app.get('/api/admin/courses/:id/lessons', requireAdmin, async (req, res, next) => { try { res.json((await pool.query('SELECT * FROM lessons WHERE course_id=$1 ORDER BY position,id', [req.params.id])).rows); } catch (e) { next(e); } });
app.post('/api/admin/courses/:id/lessons', requireAdmin, async (req, res, next) => {
  const title = str(req.body.title, 200), vid = ytId(req.body.video_url);
  if (!title || !vid) return res.status(400).json({ error: 'Enter a title and a valid YouTube video link.' });
  try { res.json((await pool.query('INSERT INTO lessons (course_id,title,video_id,position) VALUES ($1,$2,$3,$4) RETURNING *', [req.params.id, title, vid, parseInt(req.body.position) || 0])).rows[0]); } catch (e) { next(e); }
});
app.delete('/api/admin/lessons/:id', requireAdmin, async (req, res, next) => { try { await pool.query('DELETE FROM lessons WHERE id=$1', [req.params.id]); res.json({ ok: true }); } catch (e) { next(e); } });
app.get('/api/admin/messages', requireAdmin, async (req, res, next) => { try { res.json((await pool.query('SELECT * FROM messages ORDER BY created_at DESC')).rows); } catch (e) { next(e); } });
app.put('/api/admin/messages/:id/read', requireAdmin, async (req, res, next) => { try { await pool.query('UPDATE messages SET is_read=TRUE WHERE id=$1', [req.params.id]); res.json({ ok: true }); } catch (e) { next(e); } });
app.delete('/api/admin/messages/:id', requireAdmin, async (req, res, next) => { try { await pool.query('DELETE FROM messages WHERE id=$1', [req.params.id]); res.json({ ok: true }); } catch (e) { next(e); } });
app.get('/api/admin/survey', requireAdmin, async (req, res, next) => { try { res.json((await pool.query('SELECT * FROM survey_responses ORDER BY created_at DESC')).rows); } catch (e) { next(e); } });
app.get('/api/admin/survey.csv', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM survey_responses ORDER BY created_at DESC');
    const cols = ['id', ...SURVEY, 'created_at'], q = v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
    res.type('text/csv').set('Content-Disposition', 'attachment; filename=survey.csv').send([cols.join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\n'));
  } catch (e) { next(e); }
});

// Unknown API routes return JSON; unknown pages return the friendly 404 page.
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  console.error(err);
  res.status(err.code === '23505' ? 409 : 500).json({ error: err.code === '23505' ? 'That slug already exists.' : 'Server error' });
});
if (require.main === module) app.listen(process.env.PORT || 3000, () => console.log('Running on port ' + (process.env.PORT || 3000)));
module.exports = app; // used by api/index.js on Vercel
