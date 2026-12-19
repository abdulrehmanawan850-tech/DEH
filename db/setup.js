// Creates tables and seeds the 24 courses (only if the courses table is empty).
const fs = require('fs'), path = require('path'), pool = require('./pool');
const yt = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
const C = [
 ['python','Python Programming','Programming','Beginner','Write your first programs and learn core Python concepts.'],
 ['data-science','Data Science','Data & AI','Beginner','Learn to analyze data, find patterns and make predictions.'],
 ['machine-learning','Machine Learning','Data & AI','Intermediate','Understand how models learn and build simple ones.'],
 ['artificial-intelligence','Artificial Intelligence','Data & AI','Beginner','Understand AI concepts, uses and limits.'],
 ['web-development','Web Development','Web & Apps','Beginner','Build web pages with HTML, CSS and JavaScript.'],
 ['full-stack','Full Stack Development','Web & Apps','Intermediate','Connect a front end to a back end and a database.'],
 ['java','Java Programming','Programming','Beginner','Learn Java step by step, from syntax to objects.'],
 ['cpp','C++ Programming','Programming','Beginner','Write, compile and run C++ programs.'],
 ['csharp','C# Programming','Programming','Beginner','Build applications with C# and .NET.'],
 ['aspnet-core','ASP.NET Core','Web & Apps','Intermediate','Build web apps and APIs with ASP.NET Core.'],
 ['android','Android Development','Web & Apps','Intermediate','Build mobile apps for Android.'],
 ['game-development','Game Development','Design & Creative','Beginner','Create simple games from scratch.'],
 ['ui-ux','UI/UX Design','Design & Creative','Beginner','Design interfaces people find easy to use.'],
 ['graphic-design','Graphic Design','Design & Creative','Beginner','Create posters, logos and social media visuals.'],
 ['video-editing','Video Editing','Design & Creative','Beginner','Cut, enhance and export videos.'],
 ['digital-marketing','Digital Marketing','Business & Career','Beginner','Promote a brand or business online.'],
 ['seo','SEO','Business & Career','Beginner','Help web pages rank higher in search results.'],
 ['cyber-security','Cyber Security','Security','Beginner','Protect accounts, devices and data online.'],
 ['cloud-computing','Cloud Computing','Infrastructure','Beginner','Learn to deploy and scale apps in the cloud.'],
 ['blockchain','Blockchain Technology','Infrastructure','Beginner','Understand how blockchains work and where they are used.'],
 ['digital-business','Digital Business','Business & Career','Beginner','Start and grow a business online.'],
 ['data-analysis','Data Analysis','Data & AI','Beginner','Clean, analyze and present data.'],
 ['project-management','Project Management','Business & Career','Beginner','Plan, organize and deliver projects.'],
 ['freelancing','Freelancing','Business & Career','Beginner','Find clients and work remotely.']
];
(async () => {
  await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  const { rows } = await pool.query('SELECT COUNT(*)::int n FROM courses');
  if (rows[0].n === 0) {
    for (const [i, c] of C.entries()) {
      await pool.query(
        `INSERT INTO courses (slug,title,category,level,description,url,image,sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [c[0], c[1], c[2], c[3], c[4], yt(c[1] + ' full course for beginners'), `/assets/courses/${c[0]}.jpg`, i + 1]);
    }
    console.log('Seeded 24 courses.');
  } else console.log('Courses already exist, skipped seeding.');
  console.log('Database ready.');
  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
