const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const date = d => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString(); };
const has = (q, ...vals) => !q || vals.join(' ').toLowerCase().includes(q.toLowerCase().trim());

/* ---------- feedback: toasts and a confirm dialog (replaces the browser's confirm()) ---------- */
function toast(msg, type = 'ok') {
  const el = document.createElement('div'); el.className = 'toast' + (type === 'err' ? ' err' : ''); el.textContent = msg;
  if (type === 'err') el.setAttribute('role', 'alert');
  $('#toasts').appendChild(el); setTimeout(() => el.remove(), type === 'err' ? 7000 : 4000);
}
let confirmDone = null;
function ask(text, okLabel = 'Delete', title = 'Are you sure?') {
  $('#ctitle').textContent = title; $('#ctext').textContent = text; $('#cok').textContent = okLabel;
  return new Promise(res => { confirmDone = res; $('#confirm').showModal(); $('#cno').focus(); });
}
const closeConfirm = v => { const d = confirmDone; confirmDone = null; if ($('#confirm').open) $('#confirm').close(); d && d(v); };
$('#cok').onclick = () => closeConfirm(true); $('#cno').onclick = () => closeConfirm(false);
$('#confirm').addEventListener('cancel', () => { confirmDone && (confirmDone(false), confirmDone = null); });

/* ---------- api ---------- */
async function api(url, method = 'GET', body) {
  let r;
  try { r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); }
  catch { throw new Error('Could not reach the server. Check your connection and try again.'); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && url !== '/api/admin/login') { show(false); throw new Error('Your session ended. Please sign in again.'); }
  if (!r.ok) throw new Error(d.error || 'Something went wrong (' + r.status + ')');
  return d;
}
/* Runs an action and always tells the admin what happened. */
async function act(fn, success) {
  try { const v = await fn(); if (success) toast(success); return v; }
  catch (err) { toast(err.message, 'err'); return undefined; }
}
let courses = [], messages = [], survey = [], curCourse = null;
function show(on) { $('#login').hidden = on; $('#app').hidden = !on; if (on) loadAll(); }

/* ---------- sign in / out ---------- */
$('#lf').addEventListener('submit', async e => {
  e.preventDefault(); $('#lerr').textContent = '';
  const data = Object.fromEntries(new FormData(e.target));
  if (!data.username || !data.password) { $('#lerr').textContent = 'Enter your username and password.'; return; }
  try { await api('/api/admin/login', 'POST', data); e.target.reset(); show(true); }
  catch (err) { $('#lerr').textContent = err.message; }
});
$('#out').onclick = async () => { await act(() => api('/api/admin/logout', 'POST')); show(false); toast('Signed out.'); };

/* ---------- tabs (arrow keys move between tabs) ---------- */
const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
function selectTab(b) {
  tabs.forEach(x => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $('#t-' + x.dataset.t).hidden = !on; });
}
tabs.forEach((b, i) => {
  b.onclick = () => selectTab(b);
  b.addEventListener('keydown', e => {
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return;
    const t = tabs[(i + n + tabs.length) % tabs.length]; selectTab(t); t.focus(); e.preventDefault();
  });
});

/* ---------- courses ---------- */
function renderCourses() {
  const q = $('#cq').value, list = courses.filter(c => has(q, c.title, c.slug, c.category, c.provider));
  $('#ccount').textContent = courses.length;
  $('#cbody').innerHTML = list.map(c => `<tr><td>${esc(c.sort_order)}</td><td>${esc(c.title)}<span class="slug">${esc(c.slug)}</span></td><td>${esc(c.category)}</td>
    <td><span class="st ${c.published ? 'ok' : 'off'}">${c.published ? 'Published' : 'Hidden'}</span><span class="st ${c.verified ? 'ok' : 'warn'}">${c.verified ? 'Verified link' : 'Not verified'}</span></td>
    <td><button class="btn alt sm" type="button" data-les="${c.id}">Lessons (${c.lesson_count ?? 0})</button></td>
    <td><div class="acts"><button class="btn sm" type="button" data-edit="${c.id}">Edit</button><button class="btn danger sm" type="button" data-del="${c.id}">Delete</button></div></td></tr>`).join('')
    || `<tr><td colspan="6" class="empty-row">${courses.length ? 'No courses match your search.' : 'No courses yet. Add one above.'}</td></tr>`;
}
async function loadCourses() { courses = await api('/api/admin/courses'); renderCourses(); }
$('#cq').addEventListener('input', renderCourses);
$('#cbody').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.les) openLessons(+b.dataset.les);
  if (b.dataset.edit) {
    const c = courses.find(x => x.id == b.dataset.edit), f = $('#cf');
    for (const k of ['id', 'title', 'slug', 'category', 'provider', 'level', 'language', 'url', 'image', 'description', 'sort_order']) f.elements[k].value = c[k] ?? '';
    f.elements.verified.checked = !!c.verified; f.elements.published.checked = !!c.published;
    $('#ftitle').textContent = 'Edit course: ' + c.title; $('#cmsg').textContent = '';
    $('#ftitle').scrollIntoView?.({ block: 'start' }); f.elements.title.focus({ preventScroll: true });
  }
  if (b.dataset.del) {
    const c = courses.find(x => x.id == b.dataset.del);
    if (await ask(`Delete "${c.title}" and its lessons permanently? This cannot be undone.`)) { await act(() => api('/api/admin/courses/' + c.id, 'DELETE'), 'Course deleted.'); if (curCourse?.id === c.id) $('#lbox').hidden = true; await act(loadCourses); }
  }
});
function clearForm() { $('#cf').reset(); $('#cf').elements.id.value = ''; $('#ftitle').textContent = 'Add course'; }
$('#cancel').onclick = () => { clearForm(); $('#cmsg').textContent = ''; };
$('#cf').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)), msg = $('#cmsg');
  d.verified = f.elements.verified.checked; d.published = f.elements.published.checked;
  if (!d.title.trim() || !d.slug.trim() || !d.category.trim()) { msg.className = 'status err'; msg.textContent = 'Title, slug and category are required.'; return; }
  if (d.url && !/^https?:\/\//i.test(d.url)) { msg.className = 'status err'; msg.textContent = 'The course link must start with http:// or https://'; return; }
  if (d.verified && !d.url) { msg.className = 'status err'; msg.textContent = 'A verified course needs a link.'; return; }
  try {
    const editing = !!d.id; await api('/api/admin/courses' + (editing ? '/' + d.id : ''), editing ? 'PUT' : 'POST', d);
    msg.className = 'status ok'; msg.textContent = 'Saved.'; toast(editing ? 'Course updated.' : 'Course added.'); clearForm(); await loadCourses();
  } catch (err) { msg.className = 'status err'; msg.textContent = err.message; toast(err.message, 'err'); }
});

/* ---------- lessons ---------- */
async function openLessons(id) {
  curCourse = courses.find(c => c.id === id); $('#lbox').hidden = false; $('#ltitle').textContent = 'Lessons: ' + curCourse.title;
  const l = await act(() => api(`/api/admin/courses/${id}/lessons`)); if (!l) return;
  $('#lbody').innerHTML = l.map(x => `<tr><td>${esc(x.position)}</td><td>${esc(x.title)}</td><td><a href="https://youtu.be/${esc(x.video_id)}" target="_blank" rel="noopener noreferrer">${esc(x.video_id)}</a></td><td><button class="btn danger sm" type="button" data-ldel="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td class="empty-row">No lessons yet.</td></tr>';
  $('#lbox').scrollIntoView?.({ behavior: 'smooth' });
}
$('#lbody').addEventListener('click', async e => {
  const id = e.target.dataset.ldel; if (!id) return;
  if (await ask('Delete this lesson?')) { await act(() => api('/api/admin/lessons/' + id, 'DELETE'), 'Lesson deleted.'); await act(loadCourses); openLessons(curCourse.id); }
});
$('#lf2').addEventListener('submit', async e => {
  e.preventDefault(); const msg = $('#lmsg');
  try {
    await api(`/api/admin/courses/${curCourse.id}/lessons`, 'POST', Object.fromEntries(new FormData(e.target)));
    e.target.reset(); msg.className = 'status ok'; msg.textContent = 'Lesson added.'; toast('Lesson added.'); await loadCourses(); openLessons(curCourse.id);
  } catch (err) { msg.className = 'status err'; msg.textContent = err.message; toast(err.message, 'err'); }
});

/* ---------- messages ---------- */
function renderMessages() {
  const q = $('#mq').value, list = messages.filter(m => has(q, m.name, m.email, m.message)), unread = messages.filter(m => !m.is_read).length;
  $('#mbadge').hidden = !unread; $('#mbadge').textContent = unread;
  $('#mbody').innerHTML = list.map(x => `<tr class="${x.is_read ? '' : 'unread'}"><td>${date(x.created_at)}</td><td>${esc(x.name)}<br><a href="mailto:${esc(x.email)}">${esc(x.email)}</a></td><td class="msg-text">${esc(x.message)}</td>
    <td><div class="acts">${x.is_read ? '' : `<button class="btn alt sm" type="button" data-read="${x.id}">Mark read</button>`}<button class="btn danger sm" type="button" data-mdel="${x.id}">Delete</button></div></td></tr>`).join('')
    || `<tr><td colspan="4" class="empty-row">${messages.length ? 'No messages match your search.' : 'No messages yet.'}</td></tr>`;
}
async function loadMessages() { messages = await api('/api/admin/messages'); renderMessages(); }
$('#mq').addEventListener('input', renderMessages);
$('#mbody').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.read) { await act(() => api(`/api/admin/messages/${b.dataset.read}/read`, 'PUT'), 'Marked as read.'); await act(loadMessages); }
  if (b.dataset.mdel && await ask('Delete this message permanently?')) { await act(() => api('/api/admin/messages/' + b.dataset.mdel, 'DELETE'), 'Message deleted.'); await act(loadMessages); }
});

/* ---------- survey ---------- */
const SURVEY_COLS = ['education_level', 'has_computer', 'wants_to_learn', 'took_online_course', 'knows_suspicious_link', 'knows_otp_risk', 'biggest_challenge', 'would_recommend'];
async function loadSurvey() {
  survey = await api('/api/admin/survey'); $('#scount').textContent = survey.length;
  $('#sbody').innerHTML = survey.map(r => `<tr><td>${date(r.created_at)}</td>${SURVEY_COLS.map(k => `<td>${esc(r[k])}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="9" class="empty-row">No responses yet.</td></tr>';
}

const loadAll = () => Promise.all([loadCourses(), loadMessages(), loadSurvey()]).catch(err => toast(err.message, 'err'));
fetch('/api/admin/me').then(r => r.json()).then(d => show(d.admin)).catch(() => show(false));
