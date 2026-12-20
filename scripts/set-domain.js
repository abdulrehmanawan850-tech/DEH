// Usage: node scripts/set-domain.js https://your-domain.com
// Replaces the placeholder https://YOUR-DOMAIN.com in all public files (canonical, og:image, sitemap, robots, JSON-LD).
const fs = require('fs'), path = require('path');
const arg = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$/i.test(arg)) { console.error('Give a full https address with no path, e.g. https://example.com'); process.exit(1); }
const root = path.join(__dirname, '../public'); let files = 0, hits = 0;
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), st = fs.statSync(p);
  if (st.isDirectory()) walk(p); else if (/\.(html|xml|txt|json|webmanifest)$/.test(f)) { const s = fs.readFileSync(p, 'utf8'); const n = s.split('https://YOUR-DOMAIN.com').length - 1;
    if (n) { fs.writeFileSync(p, s.split('https://YOUR-DOMAIN.com').join(arg)); files++; hits += n; } } } })(root);
console.log(`Replaced ${hits} occurrence(s) in ${files} file(s) with ${arg}`);
