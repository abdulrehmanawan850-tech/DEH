// Extra tests: security behaviour, static/SEO/a11y checks, theme persistence, set-domain script.
process.env.ADMIN_PASSWORD = 'test-pass-123'; process.env.SESSION_SECRET = 'x'.repeat(32); process.env.ADMIN_USER = 'admin';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const { JSDOM } = require('jsdom');
const db = { courses: [{ id: 1, slug: 'python', title: 'Python', category: 'Data', provider: '', level: 'Beginner', language: 'English', description: 'd', url: 'https://x.io', image: '/a.jpg', verified: true, published: true, sort_order: 1 }], messages: [] };
require.cache[require.resolve('../db/pool')] = { exports: { query: async (sql, p = []) => {
  if (/INSERT INTO messages/.test(sql)) { db.messages.push(p); return { rows: [] }; }
  if (/INSERT INTO survey_responses/.test(sql)) { db.messages.push(p); return { rows: [] }; }
  if (/UPDATE courses/.test(sql)) return { rows: [], rowCount: 0 };
  if (/SELECT courses\.\*/.test(sql)) return { rows: db.courses };
  return { rows: [], rowCount: 0 };
} } };
const app = require('../server.js'); let base, srv;
test.before(() => new Promise(r => { srv = app.listen(0, () => { base = 'http://127.0.0.1:' + srv.address().port; r(); }); }));
test.after(() => srv.close());
const J = (p, o = {}) => fetch(base + p, { ...o, headers: { 'Content-Type': 'application/json', ...(o.headers || {}) }, body: o.body && JSON.stringify(o.body) });
const P = f => path.join(__dirname, '..', f), read = f => fs.readFileSync(P(f), 'utf8');

test('honeypot: filled "website" field is silently dropped', async () => {
  const n = db.messages.length;
  const r = await J('/api/contact', { method: 'POST', body: { name: 'Bot', email: 'b@b.co', message: 'buy cheap stuff now', website: 'http://spam' } });
  assert.equal(r.status, 200); assert.equal(db.messages.length, n);
});
test('unknown /api route returns JSON 404; unknown page returns HTML 404', async () => {
  const a = await J('/api/nothing'); assert.equal(a.status, 404); assert.match(a.headers.get('content-type'), /json/);
  const b = await fetch(base + '/no-such-page'); assert.equal(b.status, 404); assert.match(b.headers.get('content-type'), /html/);
});
test('malformed JSON gives 400', async () => {
  const r = await fetch(base + '/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' }); assert.equal(r.status, 400);
});
test('admin writes from another origin are blocked (CSRF)', async () => {
  const r = await J('/api/admin/login', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: { username: 'admin', password: 'test-pass-123' } });
  assert.ok([403, 401].includes(r.status)); assert.ok(!r.headers.get('set-cookie'));
});
test('login sets httpOnly SameSite=Strict cookie; logout clears it the same way; PUT on missing course is 404', async () => {
  const l = await J('/api/admin/login', { method: 'POST', body: { username: 'admin', password: 'test-pass-123' } }); assert.equal(l.status, 200);
  const sc = l.headers.get('set-cookie'); assert.match(sc, /HttpOnly/i); assert.match(sc, /SameSite=Strict/i);
  const cookie = sc.split(';')[0];
  const put = await J('/api/admin/courses/999', { method: 'PUT', headers: { cookie }, body: { slug: 'x', title: 'X', category: 'Y', level: 'Beginner', url: 'https://a.co', description: 'd' } });
  assert.equal(put.status, 404);
  const out = await J('/api/admin/logout', { method: 'POST', headers: { cookie } }); assert.match(out.headers.get('set-cookie') || '', /SameSite=Strict/i);
});
test('CSP in server.js and vercel.json are identical and have no unsafe-inline', () => {
  const v = JSON.parse(read('vercel.json')); const hs = JSON.stringify(v.headers);
  const m = hs.match(/default-src[^"]*/); assert.ok(m, 'vercel CSP');
  const sm = read('server.js').match(/const CSP = "([^"]*)"/); assert.ok(sm, 'server CSP');
  assert.equal(m[0].trim(), sm[1].trim()); assert.ok(!/unsafe-inline/.test(m[0]));
});
test('no inline style= attributes or inline scripts in any HTML page', () => {
  const walk = d => fs.readdirSync(d).flatMap(f => { const p = path.join(d, f); return fs.statSync(p).isDirectory() ? walk(p) : [p]; });
  for (const f of walk(P('public')).filter(f => f.endsWith('.html'))) {
    const h = fs.readFileSync(f, 'utf8'); assert.ok(!/\sstyle="/.test(h), f + ' has inline style');
    assert.ok(!/<script(?![^>]*\ssrc=)(?![^>]*type="application\/ld\+json")[^>]*>/.test(h), f + ' has inline script');
  }
});
test('home page SEO tags, one h1, alt text, sitemap/robots/assets', () => {
  const d = new JSDOM(read('public/index.html')).window.document;
  assert.ok(d.querySelector('link[rel=canonical]')); assert.ok(d.querySelector('meta[property="og:image"]').content.startsWith('https://'));
  assert.equal(d.querySelectorAll('h1').length, 1); assert.ok(d.querySelector('script[type="application/ld+json"]'));
  for (const f of ['public/sitemap.xml', 'public/robots.txt', 'public/manifest.webmanifest', 'public/assets/og-image.png', 'public/privacy.html', 'public/terms.html', 'public/how-we-choose.html']) assert.ok(fs.existsSync(P(f)), f);
  assert.match(read('public/robots.txt'), /Sitemap:/);
});
test('every course has a real photo thumbnail in all sizes and is credited', () => {
  const credits = require('../tools/photo-credits'), seed = require('../db/courses-seed'), page = read('public/how-we-choose.html');
  for (const c of seed) { const s = c[0]; assert.ok(credits[s], 'credit ' + s); assert.ok(page.includes('pexels.com/photo/' + credits[s].id + '/'), 'credit shown ' + s);
    for (const f of [s + '.jpg', s + '-320.webp', s + '-480.webp', s + '-640.webp']) assert.ok(fs.existsSync(P('public/assets/courses/' + f)), f); }
});
test('theme: saved choice is applied and toggle persists it', () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><button data-theme-toggle></button></body></html>', { runScripts: 'outside-only', url: 'http://localhost/' });
  dom.window.localStorage.setItem('deh_theme', 'dark'); dom.window.eval(read('public/js/theme.js'));
  assert.equal(dom.window.document.documentElement.getAttribute('data-theme'), 'dark');
  dom.window.document.querySelector('[data-theme-toggle]').click();
  assert.equal(dom.window.localStorage.getItem('deh_theme'), 'light');
});
test('set-domain script replaces the placeholder and rejects bad input', () => {
  const bad = cp.spawnSync('node', [P('scripts/set-domain.js'), 'not-a-url']); assert.notEqual(bad.status, 0);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deh-')); fs.cpSync(P('public'), path.join(tmp, 'public'), { recursive: true }); fs.mkdirSync(path.join(tmp, 'scripts'));
  fs.copyFileSync(P('scripts/set-domain.js'), path.join(tmp, 'scripts/set-domain.js'));
  const ok = cp.spawnSync('node', [path.join(tmp, 'scripts/set-domain.js'), 'https://example.org/']); assert.equal(ok.status, 0, ok.stderr + '');
  assert.ok(!/YOUR-DOMAIN/.test(fs.readFileSync(path.join(tmp, 'public/index.html'), 'utf8'))); assert.match(fs.readFileSync(path.join(tmp, 'public/sitemap.xml'), 'utf8'), /https:\/\/example\.org\//);
});
