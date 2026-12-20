// Runs the REAL server.js with an in-memory fake of db/pool (no real Postgres involved).
process.env.ADMIN_PASSWORD = 'test-pass-123'; process.env.SESSION_SECRET = 'x'.repeat(32); process.env.ADMIN_USER = 'admin';
const test = require('node:test'), assert = require('node:assert');
const db = { courses: [{ id: 1, slug: 'python', title: 'Python', category: 'Data', provider: '', level: 'Beginner', language: 'English', description: 'd', url: 'https://x.io', image: '/a.jpg', verified: true, published: true, sort_order: 1, lesson_count: 1 }], lessons: [{ id: 1, course_id: 1, title: 'L1', video_id: 'dQw4w9WgXcQ', position: 1 }], messages: [], survey: [] };
require.cache[require.resolve('../db/pool')] = { exports: { query: async (sql, p = []) => {
  if (/FROM courses WHERE published ORDER/.test(sql)) return { rows: db.courses.filter(c => c.published) };
  if (/FROM courses WHERE slug=\$1/.test(sql)) return { rows: db.courses.filter(c => c.slug === p[0] && c.published) };
  if (/FROM lessons WHERE course_id=\$1 ORDER/.test(sql)) return { rows: db.lessons.filter(l => l.course_id == p[0]) };
  if (/INSERT INTO messages/.test(sql)) { db.messages.push({ id: db.messages.length + 1, name: p[0], email: p[1], message: p[2] }); return { rows: [] }; }
  if (/INSERT INTO survey_responses/.test(sql)) { db.survey.push(p); return { rows: [] }; }
  if (/SELECT courses\.\*/.test(sql)) return { rows: db.courses };
  if (/SELECT \* FROM messages/.test(sql)) return { rows: db.messages };
  if (/SELECT \* FROM survey_responses/.test(sql)) return { rows: db.survey.map((v, i) => ({ id: i + 1, education_level: v[0], has_computer: v[1], wants_to_learn: v[2], biggest_challenge: '=cmd"x', created_at: 'now' })) };
  if (/INSERT INTO lessons/.test(sql)) { const l = { id: 9, course_id: p[0], title: p[1], video_id: p[2], position: p[3] }; db.lessons.push(l); return { rows: [l] }; }
  if (/DELETE FROM lessons/.test(sql)) return { rows: [] };
  throw new Error('unmocked SQL: ' + sql);
} } };
const app = require('../server.js'); let base, srv;
test.before(() => new Promise(r => { srv = app.listen(0, () => { base = 'http://127.0.0.1:' + srv.address().port; r(); }); }));
test.after(() => srv.close());
const J = (path, o = {}) => fetch(base + path, { ...o, headers: { 'Content-Type': 'application/json', ...(o.headers || {}) }, body: o.body && JSON.stringify(o.body) });
let cookie = '';
test('public courses + single course + 404', async () => {
  const r = await J('/api/courses'); assert.equal(r.status, 200); assert.equal((await r.json())[0].slug, 'python');
  assert.equal((await (await J('/api/courses/python')).json()).lessons.length, 1);
  assert.equal((await J('/api/courses/nope')).status, 404);
});
test('security headers set and x-powered-by hidden', async () => {
  const r = await J('/api/courses'); assert.ok(r.headers.get('content-security-policy')); assert.equal(r.headers.get('x-frame-options'), 'DENY'); assert.equal(r.headers.get('x-powered-by'), null);
});
test('static pages are served', async () => {
  for (const p of ['/', '/admin/index.html', '/css/style.css', '/js/main.js', '/favicon.svg', '/robots.txt', '/assets/og-image.png', '/assets/courses/python.jpg']) assert.equal((await fetch(base + p)).status, 200, p);
});
test('contact: validation and success', async () => {
  assert.equal((await J('/api/contact', { method: 'POST', body: { name: 'A', email: 'bad', message: 'hello there' } })).status, 400);
  assert.equal((await J('/api/contact', { method: 'POST', body: { name: 'Ali', email: 'a@b.co', message: 'hello there' } })).status, 200); assert.equal(db.messages.length, 1);
});
test('survey: required fields and success', async () => {
  assert.equal((await J('/api/survey', { method: 'POST', body: { education_level: 'School' } })).status, 400);
  assert.equal((await J('/api/survey', { method: 'POST', body: { education_level: 'School', has_computer: 'Yes', wants_to_learn: 'Python' } })).status, 200);
});
test('admin endpoints reject anonymous users', async () => {
  for (const p of ['/api/admin/courses', '/api/admin/messages', '/api/admin/survey', '/api/admin/survey.csv']) assert.equal((await J(p)).status, 401, p);
  assert.equal((await (await J('/api/admin/me')).json()).admin, false);
});
test('admin login: wrong password rejected, right password sets httpOnly cookie', async () => {
  assert.equal((await J('/api/admin/login', { method: 'POST', body: { username: 'admin', password: 'wrong' } })).status, 401);
  const r = await J('/api/admin/login', { method: 'POST', body: { username: 'admin', password: 'test-pass-123' } }); assert.equal(r.status, 200);
  const sc = r.headers.get('set-cookie'); assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/); cookie = sc.split(';')[0];
});
test('tampered cookie is rejected; valid cookie works', async () => {
  assert.equal((await J('/api/admin/courses', { headers: { cookie: 'deh_admin=9999999999999.abc' } })).status, 401);
  const r = await J('/api/admin/courses', { headers: { cookie } }); assert.equal(r.status, 200); assert.equal((await r.json())[0].lesson_count, 1);
  assert.equal(r.headers.get('cache-control'), 'no-store');
});
test('admin: lessons validation, bad id guard, csv', async () => {
  const h = { cookie };
  assert.equal((await J('/api/admin/courses/1/lessons', { method: 'POST', headers: h, body: { title: 'x', video_url: 'not a link' } })).status, 400);
  const ok = await J('/api/admin/courses/1/lessons', { method: 'POST', headers: h, body: { title: 'New', video_url: 'https://youtu.be/dQw4w9WgXcQ' } }); assert.equal((await ok.json()).video_id, 'dQw4w9WgXcQ');
  assert.equal((await J('/api/admin/courses/abc/lessons', { headers: h })).status, 400);
  assert.equal((await J('/api/admin/courses', { method: 'POST', headers: h, body: { slug: 's', title: 't', category: 'c', url: 'javascript:alert(1)' } })).status, 400);
  const csv = await (await fetch(base + '/api/admin/survey.csv', { headers: h })).text(); assert.match(csv, /^id,education_level/); assert.ok(csv.includes('"\'=cmd""x"'));
});
test('login rate limit kicks in after 8 attempts', async () => {
  let last; for (let i = 0; i < 10; i++) last = (await J('/api/admin/login', { method: 'POST', body: { username: 'a', password: 'b' } })).status;
  assert.equal(last, 429);
});
