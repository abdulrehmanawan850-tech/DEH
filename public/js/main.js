const $ = s => document.querySelector(s);

/* ---------------------------------------------------------------------------------------------
   Strings that JavaScript builds (cards, counts, status messages), kept in one place.
   --------------------------------------------------------------------------------------------- */
const S = {
  'count.one': '{n} course', 'count.many': '{n} courses',
  'badge.verified': 'Verified link', 'badge.unverified': 'Not verified yet',
  'card.open': 'Open learning resource', 'card.find': 'Find courses', 'card.newtab': '(opens in a new tab)',
  'card.start': 'Start learning · {d}/{n}', 'card.continue': 'Continue learning · {d}/{n}',
  'empty.none': 'No courses match your search.', 'empty.clear': 'Clear filters',
  'empty.fail': 'Could not load courses.', 'empty.retry': 'Try again', 'cat.all': 'All',
  'road.cta': 'Show related courses',
  'form.sending': 'Sending…', 'form.ok': 'Thank you! Your response was sent.',
  'form.fail': 'We could not send your message right now. Please try again later.',
  'form.invalid': 'Please check the required fields and try again.', 'form.missing': 'Please fill in your name, a valid email and a message.',
  'player.status': 'Lesson {i} of {n} · {d} completed ({p}%)',
  'player.mark': 'Mark complete', 'player.markNext': 'Mark complete & next', 'player.next': 'Next lesson', 'player.done': 'Course completed',
  'player.doneLabel': 'Completed: {title}', 'player.videoTitle': 'Lesson video: {title}',
 
  'nav.themeToDark': 'Switch to dark theme', 'nav.themeToLight': 'Switch to light theme'
};
const ROADS = [
  { id: 'web', q: 'web', title: 'Web Development', steps: ['HTML fundamentals', 'CSS fundamentals', 'Responsive design', 'JavaScript fundamentals', 'Build a small website'] },
  { id: 'data', q: 'data', title: 'Data Science', steps: ['Python basics', 'NumPy and Pandas', 'Data cleaning and analysis', 'Data visualization', 'Beginner data project'] },
  { id: 'marketing', q: 'marketing', title: 'Digital Marketing', steps: ['Marketing fundamentals', 'SEO', 'Social media marketing', 'Ads fundamentals', 'Create a sample campaign'] },
  { id: 'freelance', q: 'freelanc', title: 'Freelancing', steps: ['Identify a skill', 'Build sample work', 'Client communication', 'Platform policies and proposals', 'Practice with a mock project'] },
  { id: 'ai', q: 'artificial', title: 'Artificial Intelligence', steps: ['AI concepts', 'Generative AI and responsible use', 'Machine learning basics', 'Data and model limits', 'Small learning project'] },
  { id: 'cyber', q: 'cyber', title: 'Cybersecurity Awareness', steps: ['Digital privacy basics', 'Strong passwords and 2-step verification', 'Spot suspicious links', 'Understand phishing', 'Protect social accounts'] }
];
const LEVEL_ORDER = { Beginner: 0, Intermediate: 1, Advanced: 2 };

const fmt = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => (v && v[k] !== undefined ? v[k] : ''));
const t = (k, v) => fmt(S[k] || k, v);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reducedMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

/* ---------- navigation ---------- */
const menuButton = $('.menu');
const closeMenu = () => { $('#links').classList.remove('open'); menuButton?.setAttribute('aria-expanded', 'false'); };
menuButton?.addEventListener('click', () => {
  const open = $('#links').classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
});
$('#links').querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
document.addEventListener('click', e => { if ($('#links').classList.contains('open') && !e.target.closest('.bar')) closeMenu(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#links').classList.contains('open')) { closeMenu(); menuButton?.focus(); } });

/* ---------- courses ---------- */
let courses = [], loadFailed = false;

function thumb(c, i) {
  const m = /^(\/assets\/courses\/[a-z0-9-]+)\.jpg$/.exec(c.image || '');
  const img = `<img src="${esc(c.image)}" alt="" width="640" height="400" loading="lazy" decoding="async">`;
  if (!m) return img;
  const b = m[1];
  return `<picture><source type="image/webp" srcset="${b}-320.webp 320w, ${b}-480.webp 480w, ${b}-640.webp 640w" sizes="(max-width: 640px) 92vw, (max-width: 1020px) 45vw, 360px">${img}</picture>`;
}

function filtered() {
  const q = $('#q').value.toLowerCase().trim(), cat = $('#cat').value, lvl = $('#lvl').value;
  const ver = $('#ver')?.value || '', sort = $('#sort')?.value || '';
  const list = courses.filter(c => (!cat || c.category === cat) && (!lvl || c.level === lvl) &&
    (ver === 'verified' ? c.verified : ver === 'find' ? !c.verified : true) &&
    (!q || (c.title + ' ' + c.provider + ' ' + c.description + ' ' + c.category).toLowerCase().includes(q)));
  if (sort === 'az') list.sort((a, b) => a.title.localeCompare(b.title, 'en'));
  else if (sort === 'level') list.sort((a, b) => (LEVEL_ORDER[a.level] ?? 9) - (LEVEL_ORDER[b.level] ?? 9) || a.title.localeCompare(b.title, 'en'));
  return list;
}

function card(c, i) {
  const badge = c.verified
    ? `<span class="badge ok"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>${esc(t('badge.verified'))}</span>`
    : `<span class="badge warn">${esc(t('badge.unverified'))}</span>`;
  const by = [c.provider, c.language].filter(Boolean).map(esc).join(' · ');
  const link = c.url ? `<a class="btn alt" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.verified ? t('card.open') : t('card.find'))}<span class="sr-only"> ${esc(t('card.newtab'))}</span></a>` : '';
  return `<article class="card"><div class="im">${thumb(c, i)}${badge}</div><div class="b">
    <div class="meta"><span class="tag">${esc(c.category)}</span><span class="tag lvl">${esc(c.level)}</span></div>
    <h3 dir="auto">${esc(c.title)}</h3><p dir="auto">${esc(c.description)}</p>${by ? `<p class="muted by">${by}</p>` : ''}
    ${c.lesson_count ? lessonBtn(c) : ''}${link}</div></article>`;
}

function render() {
  const list = filtered();
  $('#count').textContent = t(list.length === 1 ? 'count.one' : 'count.many', { n: list.length });
  $('#grid').innerHTML = list.map(card).join('') ||
    `<div class="empty"><p>${esc(t('empty.none'))}</p><button class="btn alt" type="button" id="reset">${esc(t('empty.clear'))}</button></div>`;
  $('#grid').removeAttribute('aria-busy');
}

function showError() {
  $('#grid').removeAttribute('aria-busy'); $('#count').textContent = '';
  $('#grid').innerHTML = `<div class="empty"><p>${esc(t('empty.fail'))}</p><button class="btn alt" type="button" id="retry">${esc(t('empty.retry'))}</button></div>`;
}

function buildChips() {
  const cur = $('#cat').value;
  const cats = [...new Set(courses.map(c => c.category))];
  $('#chips').innerHTML = [['', t('cat.all')], ...cats.map(c => [c, c])]
    .map(([v, label]) => `<button type="button" class="chip" data-cat="${esc(v)}" aria-pressed="${v === cur}">${esc(label)}</button>`).join('');
}
function syncChips() { const cur = $('#cat').value; $('#chips').querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === cur))); }

function load() {
  loadFailed = false;
  fetch('/api/courses').then(r => { if (!r.ok) throw new Error('bad status'); return r.json(); }).then(d => {
    courses = d;
    [...new Set(d.map(c => c.category))].forEach(c => $('#cat').add(new Option(c, c)));
    const n = $('#stat-courses'); if (n) n.textContent = String(d.length);
    buildChips(); render();
  }).catch(() => { loadFailed = true; showError(); });
}
load();

['#q', '#cat', '#lvl', '#sort', '#ver'].forEach(s => $(s)?.addEventListener('input', () => { syncChips(); render(); }));
$('#chips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  $('#cat').value = b.dataset.cat; syncChips(); render();
});
const resetFilters = () => { ['#q', '#cat', '#lvl', '#sort', '#ver'].forEach(s => { const el = $(s); if (el) el.value = ''; }); syncChips(); render(); };

/* ---------- roadmaps ---------- */
function renderRoads() {
  $('#road').innerHTML = ROADS.map(r => `<div class="road"><h3>${esc(r.title)}</h3><ol>${r.steps.map((s, i) => `<li>${esc(s)}</li>`).join('')}</ol><button class="btn alt" type="button" data-q="${esc(r.q)}">${esc(t('road.cta'))}</button></div>`).join('');
  const n = $('#stat-roads'); if (n) n.textContent = String(ROADS.length);
}
renderRoads();
$('#road').addEventListener('click', e => {
  const b = e.target.closest('[data-q]'); if (!b) return;
  resetFilters(); $('#q').value = b.dataset.q; render();
  $('#courses').scrollIntoView?.({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  $('#q').focus({ preventScroll: true });
});

/* ---------- forms (contact + survey) ---------- */
function wire(id, url) {
  const f = $(id), st = f.querySelector('.status'), btn = f.querySelector('button[type=submit]');
  const say = (cls, text) => { st.className = 'status ' + cls; st.textContent = text; };
  f.addEventListener('submit', async e => {
    e.preventDefault(); say('', t('form.sending'));
    const data = Object.fromEntries(new FormData(f));
    if (!data.website) delete data.website; /* honeypot: real visitors leave it empty, so it is not sent */
    if (id === '#cform' && (!(data.name || '').trim() || !(data.message || '').trim() || !/^\S+@\S+\.\S+$/.test(data.email || ''))) { say('err', t('form.missing')); return; }
    btn.disabled = true;
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (r.status === 400) { say('err', d.error || t('form.invalid')); return; }
        throw new Error('send failed');
      }
      f.reset(); say('ok', t('form.ok'));
    } catch { say('err', t('form.fail')); } finally { btn.disabled = false; }
  });
}
wire('#sform', '/api/survey'); wire('#cform', '/api/contact');

/* ---------- lessons and progress (saved in this browser only) ---------- */
const progress = {
  get() { try { return JSON.parse(localStorage.getItem('deh_progress') || '{}'); } catch { return {}; } },
  set(v) { try { localStorage.setItem('deh_progress', JSON.stringify(v)); } catch { /* storage blocked */ } }
};
const doneOf = slug => progress.get()[slug] || [];
function lessonBtn(c) { const d = doneOf(c.slug).length; return `<button class="btn" type="button" data-open="${esc(c.slug)}">${esc(t(d ? 'card.continue' : 'card.start', { d, n: c.lesson_count }))}</button>`; }

const dlg = $('#player');
let cur = null, idx = 0, opener = null;
$('#grid').addEventListener('click', async e => {
  const b = e.target.closest('[data-open]'); if (!b) return;
  const r = await fetch('/api/courses/' + encodeURIComponent(b.dataset.open)); if (!r.ok) return;
  cur = await r.json(); opener = b.dataset.open;
  const d = doneOf(cur.slug);
  idx = Math.max(0, cur.lessons.findIndex(l => !d.includes(l.video_id)));
  play(); dlg.showModal(); $('#pc').focus();
});
function play() {
  const L = cur.lessons, d = doneOf(cur.slug), l = L[idx], n = L.filter(x => d.includes(x.video_id)).length, pct = Math.round(n / L.length * 100);
  $('#pt').textContent = cur.title;
  $('#pf').src = 'https://www.youtube-nocookie.com/embed/' + l.video_id;
  $('#pf').title = t('player.videoTitle', { title: l.title });
  $('#pfill').style.width = pct + '%';
  $('#pbar').setAttribute('aria-valuenow', String(pct));
  $('#ptext').textContent = t('player.status', { i: idx + 1, n: L.length, d: n, p: pct });
  const last = idx >= L.length - 1;
  $('#pdone').textContent = d.includes(l.video_id) ? t(last ? 'player.done' : 'player.next') : t(last ? 'player.mark' : 'player.markNext');
  $('#plist').innerHTML = L.map((x, i) => `<li class="${i === idx ? 'cur' : ''}"><input type="checkbox" data-i="${i}" aria-label="${esc(t('player.doneLabel', { title: x.title }))}" ${d.includes(x.video_id) ? 'checked' : ''}><button type="button" data-go="${i}"${i === idx ? ' aria-current="true"' : ''}>${i + 1}. ${esc(x.title)}</button></li>`).join('');
}
function toggle(vid, on) { const p = progress.get(), a = new Set(p[cur.slug] || []); on ? a.add(vid) : a.delete(vid); p[cur.slug] = [...a]; progress.set(p); }
$('#plist').addEventListener('click', e => {
  if (e.target.dataset.go) { idx = +e.target.dataset.go; play(); }
  if (e.target.dataset.i) { toggle(cur.lessons[+e.target.dataset.i].video_id, e.target.checked); play(); }
});
$('#pdone').onclick = () => { toggle(cur.lessons[idx].video_id, true); if (idx < cur.lessons.length - 1) idx++; play(); };
$('#pc').onclick = () => dlg.close();
dlg.addEventListener('close', () => {
  $('#pf').src = ''; render();
  const back = opener && [...document.querySelectorAll('[data-open]')].find(b => b.dataset.open === opener);
  (back || $('#courses'))?.focus?.(); opener = null;
});
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
/* Keyboard focus trap: Tab and Shift+Tab cycle inside the open dialog (the video itself is a separate frame). */
dlg.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const items = [...dlg.querySelectorAll('button, input, a[href]')].filter(el => !el.disabled && el.tabIndex >= 0);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1], active = document.activeElement;
  if (e.shiftKey && (active === first || !items.includes(active))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (active === last || !items.includes(active))) { e.preventDefault(); first.focus(); }
});

/* ---------- retry / reset ---------- */
$('#grid').addEventListener('click', e => {
  if (e.target.id === 'retry') { $('#grid').setAttribute('aria-busy', 'true'); $('#grid').innerHTML = '<div class="sk"></div>'.repeat(6); load(); }
  if (e.target.id === 'reset') resetFilters();
});

/* ---------- theme button label ---------- */
function applyToggles() {
  const dark = (window.DEHTheme ? window.DEHTheme.get() : document.documentElement.getAttribute('data-theme')) === 'dark';
  document.querySelectorAll('[data-theme-toggle]').forEach(b => b.setAttribute('aria-label', t(dark ? 'nav.themeToLight' : 'nav.themeToDark')));
}
document.addEventListener('deh:theme', applyToggles);
applyToggles();
window.DEH = { t, S, ROADS };
