const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const pg = await b.newPage(); await pg.setViewport({ width: 1280, height: 900 });
  const errs = []; pg.on('console', m => m.type() === 'error' && errs.push(m.text())); pg.on('pageerror', e => errs.push(String(e)));
  const base = process.argv[2];
  await pg.goto(base + '/admin', { waitUntil: 'networkidle0' });
  await pg.screenshot({ path: '/tmp/admin-login.png' });
  await pg.type('input[type=text],input[name=username],#user', 'admin'); await pg.type('input[type=password]', 'demo-pass-123');
  await Promise.all([pg.keyboard.press('Enter'), pg.waitForNetworkIdle()]);
  await new Promise(r => setTimeout(r, 800));
  await pg.screenshot({ path: '/tmp/admin-courses.png' });
  const info = await pg.evaluate(() => ({ rows: document.querySelectorAll('tbody tr').length, tabs: [...document.querySelectorAll('[role=tab]')].map(t => t.textContent.trim()) }));
  console.log(JSON.stringify(info));
  const tabs = await pg.$$('[role=tab]');
  for (let i = 1; i < tabs.length; i++) { await tabs[i].click(); await new Promise(r => setTimeout(r, 500)); await pg.screenshot({ path: `/tmp/admin-tab${i}.png` }); }
  console.log('console errors:', JSON.stringify(errs));
  await b.close();
})();
