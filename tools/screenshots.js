// Usage: node screenshots.js http://localhost:3111 outdir   (needs Chrome; set CHROME_PATH if not /usr/bin/google-chrome)
const puppeteer = require('puppeteer-core'), fs = require('fs');
const base = process.argv[2] || 'http://localhost:3111', out = process.argv[3] || '/tmp/shots';
fs.mkdirSync(out, { recursive: true });
const sizes = [['mobile', 375, 812, 2], ['tablet', 820, 1100, 1], ['desktop', 1440, 900, 1]];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
  const issues = [];
  for (const theme of ['light', 'dark']) for (const [n, w, h, dpr] of sizes) {
    const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: dpr });
    p.on('console', m => { if (['error', 'warning'].includes(m.type())) issues.push(`${n}/${theme}: ${m.text()}`); });
    p.on('pageerror', e => issues.push(`${n}/${theme} pageerror: ${e.message}`));
    await p.evaluateOnNewDocument(t => localStorage.setItem('deh_theme', t), theme);
    await p.goto(base + '/', { waitUntil: 'networkidle0' });
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }); await Promise.all([...document.images].map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))); });
    const broken = await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.currentSrc || i.src));
    if (broken.length) issues.push(`${n}/${theme}: ${broken.length} images failed to load: ${broken.slice(0, 3)}`);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) issues.push(`${n}/${theme}: horizontal overflow ${overflow}px`);
    await p.screenshot({ path: `${out}/${n}-${theme}-full.png`, fullPage: true });
    await p.close();
  }
  console.log(issues.length ? issues.join('\n') : 'no console issues, no horizontal overflow');
  await b.close();
})();
