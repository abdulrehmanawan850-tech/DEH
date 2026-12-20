# Digital Empowerment Hub

Node.js + Express + PostgreSQL (Neon). Public site, admin panel at `/admin`, survey and contact forms saved to the database.

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (Neon), `ADMIN_PASSWORD`, `SESSION_SECRET`.
3. `npm run setup` creates the tables and loads the 24 courses (safe to re-run; it won't duplicate).
4. `npm start`, then open http://localhost:3000 and http://localhost:3000/admin

## Deploy on Vercel
1. Push this folder to a GitHub repo and import it in Vercel. Framework preset: **Other**. Leave build/output settings empty.
2. Add environment variables: `DATABASE_URL`, `ADMIN_USER`, `ADMIN_PASSWORD`, `SESSION_SECRET`. For `DATABASE_URL` use Neon's **pooled** connection string (host contains `-pooler`).
3. Run `npm run setup` once from your computer with the Neon URL in `.env` (creates tables and the 24 courses).
4. Deploy. Site is at `/`, admin at `/admin`.
Notes: `public/` is served by Vercel's CDN; `/api/*` runs through `api/index.js`. Login rate limits are per serverless instance, so use a long password.
(Any Node host such as Render or Railway also works with `npm start`.)

## Lessons and progress
Admin > Courses > **Lessons**: add YouTube video links in order. Courses with lessons show "Start learning" with an in-page player. Progress (checked lessons, % complete) is saved in the learner's own browser, so it doesn't follow them to another device. After updating, run `npm run setup` again to create the `lessons` table (courses are not re-seeded).

## Before going public
- Every course link is a YouTube **search** (marked "Find courses"). In Admin > Courses, paste the exact course/playlist URL, then tick "Link verified".
- Fill in the provider/educator for each course.
- Use a long ADMIN_PASSWORD. Login is limited to 8 tries per 15 minutes per IP.
- Thumbnails are free Pexels photographs (not AI art, not provider logos). Credits are listed on `/how-we-choose#credits`; keep them. Don't imply endorsement or certificates.

## Tests
`npm test` runs 29 tests: the real API with an in-memory fake database, the real front-end in jsdom, plus security, SEO, no-inline-style, CSP-sync, theme and set-domain checks. They do not touch Neon.

## Set your real domain (required before launch)
Canonical, og:image, sitemap and robots use the placeholder `https://YOUR-DOMAIN.com`. Replace it everywhere with one command:
`npm run set-domain -- https://your-domain.com`
(files affected: `public/index.html`, `privacy.html`, `terms.html`, `404.html`, `how-we-choose.html` if present, `sitemap.xml`, `robots.txt`). In `privacy.html` and `terms.html` also replace `[Add your team or organisation name]`, and have the legal text reviewed (it is not legal advice).

## Verified links
`npm run apply-links` (needs DATABASE_URL) sets the 12 checked free resources on courses that still use a YouTube search link. Other courses stay "Not verified yet" until you add a real link in Admin.

## Preview without a database
`npm run preview` starts the site on port 3111 with an in-memory demo database (admin / demo-pass-123). Demo only.

## Rebuilding images (optional)
`cd tools && npm install && node build-assets.js` (logo, icons) and `node build-photos.js` (course photos from `tools/photo-credits.js`). Rate limiting is in memory per serverless instance, so on Vercel it is only a soft limit; use a long admin password.

## Structure
`server.js` API + auth · `db/` schema, seed, pool · `public/` site · `public/admin/` admin panel · `public/assets/courses/` 24 photo thumbnails
