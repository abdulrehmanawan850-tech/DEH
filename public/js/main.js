const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let courses = [];

function render() {
  const q = $('#q').value.toLowerCase().trim(), cat = $('#cat').value, lvl = $('#lvl').value;
  const list = courses.filter(c => (!cat || c.category === cat) && (!lvl || c.level === lvl) &&
    (!q || (c.title + ' ' + c.provider + ' ' + c.description + ' ' + c.category).toLowerCase().includes(q)));
  $('#count').textContent = list.length + (list.length === 1 ? ' course' : ' courses');
  $('#grid').innerHTML = list.map(c => `<article class="card">
    <img src="${esc(c.image)}" alt="${esc(c.title)} course artwork" loading="lazy" width="640" height="400">
    <div class="b"><div class="meta">${esc(c.category)} · ${esc(c.level)} · ${esc(c.language)}${c.provider ? ' · ' + esc(c.provider) : ''}</div>
    <h3>${esc(c.title)}</h3><p>${esc(c.description)}</p>
    ${c.lesson_count ? lessonBtn(c) : ''}${c.url ? `<a class="btn alt" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${c.verified ? 'Open learning resource' : 'Find courses'}</a>` : ''}</div></article>`).join('') || '<p>No courses match your search.</p>';
}

fetch('/api/courses').then(r => r.json()).then(d => {
  courses = d;
  [...new Set(d.map(c => c.category))].forEach(c => $('#cat').add(new Option(c, c)));
  render();
}).catch(() => { $('#count').textContent = 'Could not load courses. Please refresh.'; });
['#q', '#cat', '#lvl'].forEach(s => $(s).addEventListener('input', render));

const ROADS = {
  'Web Development': ['HTML fundamentals', 'CSS fundamentals', 'Responsive design', 'JavaScript fundamentals', 'Build a small website'],
  'Data Science': ['Python basics', 'NumPy and Pandas', 'Data cleaning and analysis', 'Data visualization', 'Beginner data project'],
  'Digital Marketing': ['Marketing fundamentals', 'SEO', 'Social media marketing', 'Ads fundamentals', 'Create a sample campaign'],
  'Freelancing': ['Identify a skill', 'Build sample work', 'Client communication', 'Platform policies and proposals', 'Practice with a mock project'],
  'Artificial Intelligence': ['AI concepts', 'Generative AI and responsible use', 'Machine learning basics', 'Data and model limits', 'Small learning project'],
  'Cybersecurity Awareness': ['Digital privacy basics', 'Strong passwords and 2-step verification', 'Spot suspicious links', 'Understand phishing', 'Protect social accounts']
};
$('#road').innerHTML = Object.entries(ROADS).map(([t, s]) => `<div class="road"><h3>${t}</h3><ol>${s.map(x => `<li>${x}</li>`).join('')}</ol></div>`).join('');

function wire(id, url) {
  const f = $(id), st = f.querySelector('.status');
  f.addEventListener('submit', async e => {
    e.preventDefault(); st.className = 'status'; st.textContent = 'Sending…';
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f))) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Something went wrong');
      f.reset(); st.className = 'status ok'; st.textContent = 'Thank you! Your response was sent.';
    } catch (err) { st.className = 'status err'; st.textContent = err.message; }
  });
}
wire('#sform', '/api/survey'); wire('#cform', '/api/contact');

// ---- lessons and progress (saved in this browser only) ----
const store = { get() { try { return JSON.parse(localStorage.getItem('deh_progress') || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem('deh_progress', JSON.stringify(v)); } catch {} } };
const doneOf = slug => store.get()[slug] || [];
function lessonBtn(c) { const d = doneOf(c.slug).length; return `<button class="btn" data-open="${esc(c.slug)}">${d ? 'Continue' : 'Start'} learning · ${d}/${c.lesson_count}</button>`; }
let cur = null, idx = 0;
$('#grid').addEventListener('click', async e => {
  const slug = e.target.dataset.open; if (!slug) return;
  const r = await fetch('/api/courses/' + encodeURIComponent(slug)); if (!r.ok) return;
  cur = await r.json(); const d = doneOf(slug);
  idx = Math.max(0, cur.lessons.findIndex(l => !d.includes(l.video_id)));
  play(); $('#player').showModal();
});
function play() {
  const L = cur.lessons, d = doneOf(cur.slug), l = L[idx], n = L.filter(x => d.includes(x.video_id)).length;
  $('#pt').textContent = cur.title;
  $('#pf').src = 'https://www.youtube-nocookie.com/embed/' + l.video_id;
  $('#pfill').style.width = Math.round(n / L.length * 100) + '%';
  $('#ptext').textContent = `Lesson ${idx + 1} of ${L.length} · ${n} completed (${Math.round(n / L.length * 100)}%)`;
  $('#pdone').textContent = d.includes(l.video_id) ? (idx < L.length - 1 ? 'Next lesson' : 'Course completed') : (idx < L.length - 1 ? 'Mark complete & next' : 'Mark complete');
  $('#plist').innerHTML = L.map((x, i) => `<li class="${i === idx ? 'cur' : ''}"><input type="checkbox" data-i="${i}" aria-label="Completed: ${esc(x.title)}" ${d.includes(x.video_id) ? 'checked' : ''}><button data-go="${i}">${i + 1}. ${esc(x.title)}</button></li>`).join('');
}
function toggle(vid, on) { const p = store.get(), a = new Set(p[cur.slug] || []); on ? a.add(vid) : a.delete(vid); p[cur.slug] = [...a]; store.set(p); }
$('#plist').addEventListener('click', e => {
  if (e.target.dataset.go) { idx = +e.target.dataset.go; play(); }
  if (e.target.dataset.i) { toggle(cur.lessons[+e.target.dataset.i].video_id, e.target.checked); play(); }
});
$('#pdone').onclick = () => { toggle(cur.lessons[idx].video_id, true); if (idx < cur.lessons.length - 1) idx++; play(); };
$('#pc').onclick = () => $('#player').close();
$('#player').addEventListener('close', () => { $('#pf').src = ''; render(); });
