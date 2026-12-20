// Demo mode: runs the real site with an in-memory fake database, so you can look at it with no Postgres.
// Usage: node scripts/preview.js [port]   (admin login in demo mode: admin / demo-pass-123)
process.env.ADMIN_PASSWORD ||= 'demo-pass-123'; process.env.SESSION_SECRET ||= 'demo-secret-demo-secret-demo-secret';
const seed = require('../db/courses-seed'), V = require('../db/verified-links');
const yt = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
const db = { courses: seed.map((c, i) => { const v = V[c[0]]; return { id: i + 1, slug: c[0], title: c[1], category: c[2], provider: v ? v.provider : '', level: (v && v.level) || c[3], language: 'English', description: c[4], url: v ? v.url : yt(c[1] + ' full course for beginners'), image: `/assets/courses/${c[0]}.jpg`, verified: !!v, published: true, sort_order: i + 1, created_at: new Date() }; }),
  lessons: [{ id: 1, course_id: 1, title: 'Welcome', video_id: 'dQw4w9WgXcQ', position: 1 }, { id: 2, course_id: 1, title: 'Variables', video_id: 'aaaaaaaaaaa', position: 2 }],
  messages: [{ id: 1, name: 'Demo Student', email: 'demo@example.com', message: 'This is a demo message.', is_read: false, created_at: new Date() }], survey: [] };
const lc = id => db.lessons.filter(l => l.course_id === id).length;
let nid = 100;
require.cache[require.resolve('../db/pool')] = { exports: { query: async (sql, p = []) => {
  if (/FROM courses WHERE published ORDER/.test(sql)) return { rows: db.courses.filter(c => c.published).map(c => ({ ...c, lesson_count: lc(c.id) })) };
  if (/FROM courses WHERE slug=\$1/.test(sql)) return { rows: db.courses.filter(c => c.slug === p[0] && c.published) };
  if (/FROM lessons WHERE course_id=\$1 ORDER/.test(sql)) return { rows: db.lessons.filter(l => l.course_id == p[0]) };
  if (/INSERT INTO messages/.test(sql)) { db.messages.unshift({ id: nid++, name: p[0], email: p[1], message: p[2], is_read: false, created_at: new Date() }); return { rows: [] }; }
  if (/INSERT INTO survey_responses/.test(sql)) { db.survey.unshift({ id: nid++, education_level: p[0], has_computer: p[1], wants_to_learn: p[2], took_online_course: p[3], knows_suspicious_link: p[4], knows_otp_risk: p[5], biggest_challenge: p[6], would_recommend: p[7], created_at: new Date() }); return { rows: [] }; }
  if (/SELECT courses\.\*/.test(sql)) return { rows: db.courses.map(c => ({ ...c, lesson_count: lc(c.id) })) };
  if (/INSERT INTO courses/.test(sql)) { const k = ['slug', 'title', 'category', 'provider', 'level', 'language', 'description', 'url', 'image', 'verified', 'published', 'sort_order']; const c = { id: nid++, created_at: new Date() }; k.forEach((x, i) => c[x] = p[i]); db.courses.push(c); return { rows: [c] }; }
  if (/UPDATE courses SET/.test(sql)) { const c = db.courses.find(x => x.id == p[12]); if (!c) return { rows: [] }; ['slug', 'title', 'category', 'provider', 'level', 'language', 'description', 'url', 'image', 'verified', 'published', 'sort_order'].forEach((x, i) => c[x] = p[i]); return { rows: [c] }; }
  if (/DELETE FROM courses/.test(sql)) { db.courses = db.courses.filter(c => c.id != p[0]); return { rows: [] }; }
  if (/SELECT \* FROM lessons/.test(sql)) return { rows: db.lessons.filter(l => l.course_id == p[0]) };
  if (/INSERT INTO lessons/.test(sql)) { const l = { id: nid++, course_id: +p[0], title: p[1], video_id: p[2], position: p[3] }; db.lessons.push(l); return { rows: [l] }; }
  if (/DELETE FROM lessons/.test(sql)) { db.lessons = db.lessons.filter(l => l.id != p[0]); return { rows: [] }; }
  if (/SELECT \* FROM messages/.test(sql)) return { rows: db.messages };
  if (/UPDATE messages/.test(sql)) { const m = db.messages.find(x => x.id == p[0]); if (m) m.is_read = true; return { rows: [] }; }
  if (/DELETE FROM messages/.test(sql)) { db.messages = db.messages.filter(m => m.id != p[0]); return { rows: [] }; }
  if (/SELECT \* FROM survey_responses/.test(sql)) return { rows: db.survey };
  throw new Error('demo db: unhandled SQL ' + sql);
} } };
const app = require('../server.js'), port = +process.argv[2] || 3000;
app.listen(port, () => console.log(`Demo site: http://localhost:${port}  (admin: ${process.env.ADMIN_USER || 'admin'} / ${process.env.ADMIN_PASSWORD})`));
