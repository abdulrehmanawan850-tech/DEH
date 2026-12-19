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
- Thumbnails are generated artwork (not provider logos). Don't imply endorsement or certificates.

## Structure
`server.js` API + auth · `db/` schema, seed, pool · `public/` site · `public/admin/` admin panel · `public/assets/courses/` 24 thumbnails
