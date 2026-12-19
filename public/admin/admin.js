const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const date = d => new Date(d).toLocaleDateString();
async function api(url, method = 'GET', body) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { show(false); throw new Error(d.error || 'Signed out'); }
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}
function show(on) { $('#login').hidden = on; $('#app').hidden = !on; if (on) loadAll(); }
let courses = [];

$('#lf').addEventListener('submit', async e => {
  e.preventDefault(); $('#lerr').textContent = '';
  try { await api('/api/admin/login', 'POST', Object.fromEntries(new FormData(e.target))); e.target.reset(); show(true); }
  catch (err) { $('#lerr').textContent = err.message; }
});
$('#out').onclick = async () => { await api('/api/admin/logout', 'POST'); show(false); };
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  ['courses', 'messages', 'survey'].forEach(t => $('#t-' + t).hidden = t !== b.dataset.t);
});

async function loadCourses() {
  courses = await api('/api/admin/courses');
  $('#cbody').innerHTML = courses.map(c => `<tr><td>${c.sort_order}</td><td>${esc(c.title)}</td><td>${esc(c.category)}</td>
    <td>${c.published ? 'Published' : 'Hidden'} · ${c.verified ? 'Verified' : 'Unverified link'}</td>
    <td><button class="btn sm" data-les="${c.id}">Lessons (${c.lesson_count ?? ''})</button></td><td><button class="btn sm" data-edit="${c.id}">Edit</button> <button class="btn sm danger" data-del="${c.id}">Delete</button></td></tr>`).join('');
}
$('#cbody').addEventListener('click', async e => {
  const ed = e.target.dataset.edit, del = e.target.dataset.del;
  if (e.target.dataset.les) { openLessons(+e.target.dataset.les); }
  if (ed) {
    const c = courses.find(x => x.id == ed), f = $('#cf');
    for (const k of ['id', 'title', 'slug', 'category', 'provider', 'level', 'language', 'url', 'image', 'description', 'sort_order']) f.elements[k].value = c[k] ?? '';
    f.elements.verified.checked = c.verified; f.elements.published.checked = c.published;
    $('#ftitle').textContent = 'Edit course'; scrollTo({ top: 0 });
  }
  if (del && confirm('Delete this course permanently?')) { await api('/api/admin/courses/' + del, 'DELETE'); loadCourses(); }
});
function clearForm() { $('#cf').reset(); $('#cf').elements.id.value = ''; $('#ftitle').textContent = 'Add course'; }
$('#cancel').onclick = clearForm;
$('#cf').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f));
  d.verified = f.elements.verified.checked; d.published = f.elements.published.checked;
  try {
    await api('/api/admin/courses' + (d.id ? '/' + d.id : ''), d.id ? 'PUT' : 'POST', d);
    $('#cmsg').className = 'status ok'; $('#cmsg').textContent = 'Saved.'; clearForm(); loadCourses();
  } catch (err) { $('#cmsg').className = 'status err'; $('#cmsg').textContent = err.message; }
});

async function loadMessages() {
  const m = await api('/api/admin/messages');
  $('#mbody').innerHTML = m.map(x => `<tr class="${x.is_read ? '' : 'unread'}"><td>${date(x.created_at)}</td><td>${esc(x.name)}<br><a href="mailto:${esc(x.email)}">${esc(x.email)}</a></td><td>${esc(x.message)}</td>
    <td>${x.is_read ? '' : `<button class="btn sm" data-read="${x.id}">Mark read</button> `}<button class="btn sm danger" data-mdel="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="4">No messages yet.</td></tr>';
}
$('#mbody').addEventListener('click', async e => {
  if (e.target.dataset.read) { await api(`/api/admin/messages/${e.target.dataset.read}/read`, 'PUT'); loadMessages(); }
  if (e.target.dataset.mdel && confirm('Delete this message?')) { await api('/api/admin/messages/' + e.target.dataset.mdel, 'DELETE'); loadMessages(); }
});
async function loadSurvey() {
  const s = await api('/api/admin/survey'); $('#scount').textContent = s.length;
  $('#sbody').innerHTML = s.map(r => `<tr><td>${date(r.created_at)}</td>${['education_level', 'has_computer', 'wants_to_learn', 'took_online_course', 'knows_suspicious_link', 'knows_otp_risk', 'biggest_challenge', 'would_recommend'].map(k => `<td>${esc(r[k])}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="9">No responses yet.</td></tr>';
}
const loadAll = () => Promise.all([loadCourses(), loadMessages(), loadSurvey()]).catch(() => {});
fetch('/api/admin/me').then(r => r.json()).then(d => show(d.admin));

let curCourse = null;
async function openLessons(id) {
  curCourse = courses.find(c => c.id === id); $('#lbox').hidden = false; $('#ltitle').textContent = 'Lessons: ' + curCourse.title;
  const l = await api(`/api/admin/courses/${id}/lessons`);
  $('#lbody').innerHTML = l.map(x => `<tr><td>${x.position}</td><td>${esc(x.title)}</td><td><a href="https://youtu.be/${esc(x.video_id)}" target="_blank" rel="noopener">${esc(x.video_id)}</a></td><td><button class="btn sm danger" data-ldel="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td>No lessons yet.</td></tr>';
  $('#lbox').scrollIntoView({ behavior: 'smooth' });
}
$('#lbody').addEventListener('click', async e => { if (e.target.dataset.ldel && confirm('Delete this lesson?')) { await api('/api/admin/lessons/' + e.target.dataset.ldel, 'DELETE'); openLessons(curCourse.id); loadCourses(); } });
$('#lf2').addEventListener('submit', async e => {
  e.preventDefault();
  try { await api(`/api/admin/courses/${curCourse.id}/lessons`, 'POST', Object.fromEntries(new FormData(e.target))); e.target.reset(); $('#lmsg').className = 'status ok'; $('#lmsg').textContent = 'Lesson added.'; await loadCourses(); openLessons(curCourse.id); }
  catch (err) { $('#lmsg').className = 'status err'; $('#lmsg').textContent = err.message; }
});
