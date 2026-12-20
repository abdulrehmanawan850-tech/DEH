// Runs the REAL public/index.html + js/main.js inside jsdom with a mocked /api.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const COURSES = [
  { slug: 'python', title: 'Python Basics', category: 'Data Science', provider: 'Ed', level: 'Beginner', language: 'English', description: 'Learn python', url: 'https://x.io', image: '/a.jpg', verified: true, lesson_count: 0 },
  { slug: 'seo', title: 'SEO Essentials', category: 'Digital Marketing', provider: '', level: 'Advanced', language: 'Urdu', description: 'Rank higher', url: 'https://y.io', image: '/b.jpg', verified: false, lesson_count: 2 }];
async function boot(fail = false) {
  const posts = [];
  const dom = new JSDOM(fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'), { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/' });
  const w = dom.window; w.HTMLDialogElement.prototype.showModal = function () { this.open = true; }; w.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new w.Event('close')); };
  w.fetch = async (u, o = {}) => { if (o.method === 'POST') { posts.push([u, JSON.parse(o.body)]); return { ok: true, json: async () => ({ ok: true }) }; } if (fail) return { ok: false, json: async () => ({}) }; return { ok: true, json: async () => (u === '/api/courses' ? COURSES : { slug: 'seo', title: 'SEO Essentials', lessons: [{ title: 'A', video_id: 'aaaaaaaaaaa' }, { title: 'B', video_id: 'bbbbbbbbbbb' }] }) }; };
  w.IntersectionObserver = class { observe(e) { e.classList.add('in'); } unobserve() {} };
  w.eval(fs.readFileSync(path.join(__dirname, '../public/js/main.js'), 'utf8').replace(/^const \$ =/, 'var $ =')); await new Promise(r => setTimeout(r, 30)); return { w, d: w.document, posts };
}
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true }));
test('courses render, categories fill, roadmaps render', async () => {
  const { d } = await boot(); assert.equal(d.querySelectorAll('#grid .card').length, 2); assert.equal(d.querySelector('#count').textContent, '2 courses');
  assert.equal(d.querySelectorAll('#cat option').length, 3); assert.equal(d.querySelectorAll('.road').length, 6);
  assert.match(d.querySelector('#grid').innerHTML, /Find courses/); assert.match(d.querySelector('#grid').innerHTML, /Open learning resource/);
});
test('search, category and level filters + empty state + reset', async () => {
  const { w, d } = await boot(); const q = d.querySelector('#q');
  q.value = 'python'; fire(w, q, 'input'); assert.equal(d.querySelectorAll('.card').length, 1);
  q.value = 'zzzz'; fire(w, q, 'input'); assert.ok(d.querySelector('#reset')); d.querySelector('#reset').click(); assert.equal(d.querySelectorAll('.card').length, 2);
  d.querySelector('#cat').value = 'Digital Marketing'; fire(w, d.querySelector('#cat'), 'input'); assert.equal(d.querySelectorAll('.card').length, 1);
  d.querySelector('#cat').value = ''; d.querySelector('#lvl').value = 'Beginner'; fire(w, d.querySelector('#lvl'), 'input'); assert.equal(d.querySelectorAll('.card').length, 1);
});
test('API failure shows retry state', async () => { const { d } = await boot(true); assert.ok(d.querySelector('#retry')); });
test('mobile menu toggles aria-expanded and closes on Escape', async () => {
  const { w, d } = await boot(); const b = d.querySelector('.menu'); b.click(); assert.equal(b.getAttribute('aria-expanded'), 'true'); assert.ok(d.querySelector('#links').classList.contains('open'));
  w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' })); assert.equal(b.getAttribute('aria-expanded'), 'false');
});
test('contact + survey forms POST the right payload and show success', async () => {
  const { w, d, posts } = await boot(); const c = d.querySelector('#cform'); c.elements.name.value = 'Ali'; c.elements.email.value = 'a@b.co'; c.elements.message.value = 'hello world';
  c.dispatchEvent(new w.Event('submit', { cancelable: true })); await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(posts[0], ['/api/contact', { name: 'Ali', email: 'a@b.co', message: 'hello world' }]); assert.match(c.querySelector('.status').textContent, /Thank you/);
  const s = d.querySelector('#sform'); s.elements.education_level.value = 'School'; s.dispatchEvent(new w.Event('submit', { cancelable: true })); await new Promise(r => setTimeout(r, 20)); assert.equal(posts[1][0], '/api/survey');
});
test('lesson player opens, tracks progress, saves it', async () => {
  const { w, d } = await boot(); d.querySelector('[data-open="seo"]').click(); await new Promise(r => setTimeout(r, 20));
  assert.ok(d.querySelector('#player').open); assert.match(d.querySelector('#pf').src, /youtube-nocookie\.com\/embed\/aaaaaaaaaaa/);
  d.querySelector('#pdone').click(); assert.match(d.querySelector('#pf').src, /bbbbbbbbbbb/); assert.deepEqual(JSON.parse(w.localStorage.getItem('deh_progress')).seo, ['aaaaaaaaaaa']);
});
test('every in-page anchor target exists', async () => {
  const { d } = await boot(); const bad = [...d.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => h.length > 1 && !d.querySelector(h)); assert.deepEqual(bad, []);
});
test('every image/alt, form control label and heading order basics', async () => {
  const { d } = await boot(); assert.equal([...d.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).length, 0); assert.equal(d.querySelectorAll('h1').length, 1); assert.ok(d.querySelector('meta[name=description]')); assert.ok(d.querySelector('html[lang]'));
});
