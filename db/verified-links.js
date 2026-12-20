// Links that were actually opened and checked (see the README / final report for how). Only these may be
// marked verified. slug -> { url, provider, level? }. Applied by scripts/apply-verified-links.js.
module.exports = {
  python: { url: 'https://cs50.harvard.edu/python/', provider: 'Harvard CS50' },
  'data-science': { url: 'https://www.kaggle.com/learn', provider: 'Kaggle Learn' },
  'artificial-intelligence': { url: 'https://www.elementsofai.com/', provider: 'University of Helsinki and MinnaLearn' },
  'full-stack': { url: 'https://www.theodinproject.com/paths/full-stack-javascript', provider: 'The Odin Project' },
  java: { url: 'https://java-programming.mooc.fi/', provider: 'University of Helsinki' },
  cpp: { url: 'https://www.learncpp.com/', provider: 'LearnCpp.com' },
  'game-development': { url: 'https://cs50.harvard.edu/games/', provider: 'Harvard CS50', level: 'Intermediate' },
  'graphic-design': { url: 'https://www.canva.com/designschool/', provider: 'Canva Design School' },
  seo: { url: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide', provider: 'Google Search Central' },
  'cyber-security': { url: 'https://cs50.harvard.edu/cybersecurity/', provider: 'Harvard CS50' },
  'data-analysis': { url: 'https://www.kaggle.com/learn/pandas', provider: 'Kaggle Learn' },
  'project-management': { url: 'https://www.atlassian.com/agile/project-management', provider: 'Atlassian' }
};
