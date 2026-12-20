// Renders public/assets/og-image.png (1200x630) from HTML using the self-hosted Inter font and the logo.
const puppeteer = require('puppeteer-core'), fs = require('fs'), path = require('path');
const pub = path.resolve(__dirname, '../public');
const font = fs.readFileSync(path.join(pub, 'fonts/inter-latin.woff2')).toString('base64');
const logo = fs.readFileSync(path.join(pub, 'assets/logo.svg')).toString('base64');
const html = `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:I;font-weight:100 900;src:url(data:font/woff2;base64,${font}) format("woff2")}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;font-family:I;color:#fff;background:radial-gradient(60% 80% at 90% 10%,rgba(14,165,233,.45),transparent 70%),radial-gradient(60% 70% at 0% 100%,rgba(99,102,241,.55),transparent 70%),#0b1020;position:relative;overflow:hidden;padding:72px 80px}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:56px 56px;-webkit-mask-image:radial-gradient(ellipse at 70% 30%,#000,transparent 75%)}
.brand{display:flex;align-items:center;gap:20px;position:relative}.brand img{width:76px;height:76px;border-radius:20px}.brand b{font-size:34px;letter-spacing:-.02em;display:block}.brand small{font-size:15px;letter-spacing:.42em;color:#a5b4fc;font-weight:700}
h1{position:relative;font-size:104px;line-height:1.02;letter-spacing:-.045em;margin-top:84px;font-weight:750}h1 span{background:linear-gradient(110deg,#a5b4fc,#38bdf8);-webkit-background-clip:text;color:transparent}
p{position:relative;font-size:32px;color:#c7d2fe;margin-top:34px;font-weight:450}
</style><div class=grid></div><div class=brand><img src="data:image/svg+xml;base64,${logo}"><div><b>Digital Empowerment</b><small>HUB</small></div></div>
<h1>Learn digital skills.<br><span>Build your future.</span></h1><p>Free courses, roadmaps and safety tips, curated by students.</p>`;
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
  const p = await b.newPage(); await p.setViewport({ width: 1200, height: 630 });
  await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(pub, 'assets/og-image.png') }); await b.close(); console.log('og-image written');
})();
