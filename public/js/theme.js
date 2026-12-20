/* Loaded synchronously in <head> so the saved theme and language direction apply before first paint
   (no flash of the wrong theme). Everything is wrapped in try/catch because storage can be blocked. */
(function () {
  var root = document.documentElement, KEY = 'deh_theme';
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked: the choice just won't persist */ } }
  function systemDark() { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
  function current() { var t = root.getAttribute('data-theme'); return t === 'dark' || t === 'light' ? t : (systemDark() ? 'dark' : 'light'); }
  function paint(t) {
    var colour = t === 'dark' ? '#0B1020' : '#FFFFFF';
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) { metas[i].setAttribute('content', colour); metas[i].removeAttribute('media'); }
    var b = document.querySelectorAll('[data-theme-toggle]');
    for (var j = 0; j < b.length; j++) b[j].setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }
  function set(t, save) {
    if (t !== 'dark' && t !== 'light') return;
    root.setAttribute('data-theme', t);
    if (save) write(KEY, t);
    paint(t);
    document.dispatchEvent(new CustomEvent('deh:theme', { detail: t }));
  }
  var saved = read(KEY);
  if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);
  document.addEventListener('click', function (e) {
    var el = e.target, btn = el && el.closest ? el.closest('[data-theme-toggle]') : null;
    if (btn) set(current() === 'dark' ? 'light' : 'dark', true);
  });
  document.addEventListener('DOMContentLoaded', function () { paint(current()); document.dispatchEvent(new CustomEvent('deh:theme', { detail: current() })); });
  window.DEHTheme = { get: current, set: function (t) { set(t, true); } };
})();
