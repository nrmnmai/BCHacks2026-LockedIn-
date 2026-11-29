// Built-in (non-AI) versions of every AI task, returning the same JSON shapes as the Claude prompts in server/ai.js.
// Used when there's no API key or a call fails, so a live demo never breaks.
import { CHALLENGES, FIELDS, SKILLS, fieldOf } from './data.js';
import { PATHS, currentStage } from './career.js';
import { inferReq } from './match.js';

const has = (text, re) => re.test(text.toLowerCase());
const pick = (arr, n) => arr[Math.abs(n) % arr.length];

const TITLES = [
  [/mobile|ios|android/, 'Mobile Developer'],
  [/frontend|front-end|react|dashboard|web app/, 'Frontend Engineer'],
  [/backend|api|server|software|developer|engineer|code/, 'Software Engineer'],
  [/nurs|patient|clinic|hospital/, 'Registered Nurse'],
  [/electric|wiring|panel/, 'Electrician'],
  [/plumb/, 'Plumber'],
  [/carpent|build|construction/, 'Carpenter'],
  [/sales|close|quota|revenue/, 'Account Executive'],
  [/market|brand|campaign|social/, 'Marketing Coordinator'],
  [/design|figma|ux|ui\b/, 'Product Designer'],
  [/writ|content|copy/, 'Content Writer'],
  [/data|analytic|sql|dashboard/, 'Data Analyst'],
  [/project|coordinat|operations|ops/, 'Project Coordinator'],
  [/support|customer|service/, 'Customer Success Specialist'],
];

// Core skills for titles we can recognize, so the built-in profile doesn't depend on loose keyword hits.
const TITLE_SKILLS = {
  'Mobile Developer': ['Coding', 'Design', 'Problem Solving'],
  'Frontend Engineer': ['Coding', 'Design', 'Problem Solving'],
  'Software Engineer': ['Coding', 'Problem Solving', 'Data Analysis'],
  'Registered Nurse': ['Patient Care', 'Safety & Trades', 'Communication'],
  Electrician: ['Safety & Trades', 'Problem Solving', 'Customer Service'],
  Plumber: ['Safety & Trades', 'Problem Solving', 'Customer Service'],
  Carpenter: ['Safety & Trades', 'Problem Solving', 'Project Management'],
  'Account Executive': ['Sales', 'Customer Service', 'Communication'],
  'Marketing Coordinator': ['Writing', 'Design', 'Project Management'],
  'Product Designer': ['Design', 'Communication', 'Problem Solving'],
  'Content Writer': ['Writing', 'Communication', 'Project Management'],
  'Data Analyst': ['Data Analysis', 'Problem Solving', 'Communication'],
  'Project Coordinator': ['Project Management', 'Communication', 'Leadership'],
  'Customer Success Specialist': ['Customer Service', 'Communication', 'Problem Solving'],
};

function soulSearch({ vision = '', field = 'tech' }) {
  const v = vision.toLowerCase();
  const matchedTitle = (TITLES.find(([re]) => re.test(v)) || [])[1];
  let skills = {};
  if (matchedTitle) for (const s of TITLE_SKILLS[matchedTitle]) skills[s] = 3;
  else skills = inferReq(vision);
  if (!Object.keys(skills).length) for (const s of fieldOf(field).skills.slice(0, 3)) skills[s] = 3;
  const level = has(v, /junior|entry|apprentice|new grad|student|intern/) ? 2 : has(v, /senior|expert|principal|veteran|10\+|years of/) ? 4 : 3;
  for (const k of Object.keys(skills)) skills[k] = level;
  if (!skills.Communication) skills.Communication = Math.max(2, level - 1);
  const traits = { Collaboration: 3, Independence: 3, Pace: 3, Structure: 3 };
  if (has(v, /fast|startup|move quick|ship|hustle|scrappy/)) traits.Pace = 5;
  if (has(v, /calm|careful|steady|patient|thorough/)) traits.Pace = 2;
  if (has(v, /team|collaborat|together|pair/)) traits.Collaboration = 5;
  if (has(v, /independent|autonom|ownership|self-start|own it/)) traits.Independence = 5;
  if (has(v, /process|structured|organized|detail|safety|compliance/)) traits.Structure = 5;
  if (has(v, /scrappy|chaos|flexible|wear many hats/)) traits.Structure = 1;
  const title = matchedTitle || `${fieldOf(field).name} Specialist`;
  const top = Object.keys(skills).slice(0, 2).join(' and ');
  return {
    title,
    summary: `A ${level >= 4 ? 'senior' : level <= 2 ? 'junior' : 'mid-level'} ${title.toLowerCase()} who will help bring your vision to life.`,
    skills,
    traits,
    remoteOk: has(v, /remote|anywhere|distributed/),
    persona: `Someone strong in ${top} who ${traits.Pace >= 4 ? 'loves moving fast' : traits.Pace <= 2 ? 'takes pride in careful, steady work' : 'balances speed and care'} and ${
      traits.Collaboration >= 4 ? 'lights up working with a team' : traits.Independence >= 4 ? 'thrives with real ownership' : 'communicates clearly'
    }. They'd read your vision and think “that’s exactly what I want to build.”`,
  };
}

// What each quiz answer adds to the built-in dream job.
const DRIVE = {
  'Solving tricky problems': ['untangle the hardest problem on the team', 'Problem-solver at heart'],
  'Helping people directly': ['see the difference your work makes for real people', 'People-first'],
  'Building real things': ['ship something real every week', 'Builder'],
  'Creating and designing': ['shape how things look and feel', 'Creative'],
  'Leading and persuading': ['rally people around a plan', 'Natural leader'],
  'Always learning something new': ['pick up a new skill every quarter', 'Lifelong learner'],
};
const SIZE = {
  'Tiny startup, wear every hat': 'tiny startup',
  'Mid-size, everyone knows your name': 'mid-size company',
  'Big company, clear ladder': 'large, established company',
  'Solo: freelance or my own thing': 'freelance / independent practice',
};

function dreamJob({ field = 'tech', skills = {}, traits = {}, city = 'Vancouver', km = 25, remote = false, target, survey = [] }) {
  const path = PATHS[field];
  const at = currentStage(path, skills);
  const ans = (re) => (survey.find((s) => re.test(s.q)) || {}).a || '';
  const drive = ans(/out of bed/i);
  const size = ans(/kind of company/i);
  const where = ans(/best work/i);
  const matters = ans(/matters most/i);
  const future = ans(/five years/i);
  // Leaders aim a rung higher; "a life" stays a rung closer.
  let goal = Math.max(at + 1, Math.min(target ?? at + 1, path.length - 1));
  if (/leading a team|own thing/i.test(future)) goal = path.length - 1;
  if (/having a life/i.test(future)) goal = Math.min(goal, at + 1);
  const stage = path[Math.min(goal, path.length - 1)] || path[path.length - 1];
  const vibe = [
    traits.Pace >= 4 ? 'fast-moving' : traits.Pace <= 2 ? 'calm, well-established' : 'steady, growing',
    traits.Collaboration >= 4 ? 'tight-knit' : traits.Independence >= 4 ? 'high-ownership' : 'friendly',
  ];
  const strengths = Object.entries(skills).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const gaps = Object.entries(stage.skills).filter(([k, need]) => (skills[k] || 0) < need);
  const d = DRIVE[drive];
  const home = /home/i.test(where);
  const fromSurvey = [
    drive && `You said “${drive.toLowerCase()}”, so the role is built around it: you’d ${d ? d[0] : 'do work you care about'}.`,
    size && `${SIZE[size] ? SIZE[size][0].toUpperCase() + SIZE[size].slice(1) : size}, because that’s the kind of place you picked.`,
    matters && `Optimized for what matters most to you: ${matters.toLowerCase()}.`,
    future && `Sets you up for five years from now: “${future.toLowerCase()}”.`,
  ].filter(Boolean);
  return {
    title: stage.title,
    companyType: SIZE[size] ? `${vibe[0]} ${SIZE[size]}` : `${vibe[0]} ${fieldOf(field).name.toLowerCase()} team`,
    pitch: `You'd join a ${vibe.join(', ')} ${SIZE[size] || 'team'} as a ${stage.title}${d ? `, where you ${d[0]}` : ''}. It plays to your strengths and stretches you just enough to keep growing.`,
    dayInLife: [...(d ? [d[0][0].toUpperCase() + d[0].slice(1)] : []), ...stage.milestones.map((m) => m.replace(/^(\w)/, (c) => c.toUpperCase()))].slice(0, 3),
    whyYou: [...(d ? [`${d[1]}: it’s what drives you`] : []), ...strengths.map(([k, v]) => `${k} at L${v.toFixed(1)}, verified by your daily grind`)].slice(0, 3),
    fromSurvey: fromSurvey.slice(0, 3),
    skillsToBuild: (gaps.length ? gaps : Object.entries(stage.skills).slice(0, 1)).slice(0, 3).map(([skill, level]) => ({ skill, level })),
    where: home || remote ? `Remote-first, or within ${km} km of ${city}` : /outdoors|site|lab/i.test(where) ? `On site around ${city} (within ${km} km)` : `Within ${km} km of ${city}`,
    pay: /pay/i.test(matters) ? `${stage.pay} (aim for the top of the range)` : stage.pay,
  };
}

/** One personalised follow-up question, picked from the answers so far. */
function dreamFollowUp({ answers = [] }) {
  const all = answers.map((a) => a.a).join(' | ');
  if (/problems/i.test(all))
    return { question: 'Which kind of problem would you happily lose an afternoon to?', options: [{ e: '🔢', t: 'Numbers and data that don’t add up' }, { e: '🐛', t: 'Something broken that nobody can fix' }, { e: '🧑‍🤝‍🧑', t: 'People who can’t agree on a plan' }, { e: '⚙️', t: 'A slow process begging to be faster' }] };
  if (/helping/i.test(all))
    return { question: 'Who would you most like to help?', options: [{ e: '🩺', t: 'People who are sick or struggling' }, { e: '🛍️', t: 'Customers with a problem to solve' }, { e: '🎓', t: 'Students and people learning' }, { e: '🏘️', t: 'My local community' }] };
  if (/building/i.test(all))
    return { question: 'What would you most love to build?', options: [{ e: '📱', t: 'Apps people use every day' }, { e: '🏠', t: 'Physical spaces: homes, sites, things you can touch' }, { e: '🔌', t: 'Systems that run quietly behind the scenes' }, { e: '🧱', t: 'A business from scratch' }] };
  if (/creating|designing/i.test(all))
    return { question: 'Where should your creativity show up?', options: [{ e: '🖼️', t: 'Visual design and brands' }, { e: '✍️', t: 'Words and stories' }, { e: '🖱️', t: 'Products and how they feel to use' }, { e: '🎬', t: 'Video, social and content' }] };
  if (/leading|persuading/i.test(all))
    return { question: 'What kind of win feels best?', options: [{ e: '🤝', t: 'Closing a big deal' }, { e: '🌱', t: 'Seeing someone I coached level up' }, { e: '📦', t: 'Shipping a project on time' }, { e: '📣', t: 'Changing people’s minds' }] };
  return { question: 'Which of these sounds most like a great Tuesday?', options: [{ e: '🎓', t: 'Learning a brand-new tool' }, { e: '🗣️', t: 'Teaching someone what I know' }, { e: '🧪', t: 'Trying an experiment that might fail' }, { e: '🌐', t: 'Meeting people from other teams' }] };
}

function test({ skills = {} }) {
  const wanted = Object.keys(skills);
  const pool = [...CHALLENGES.filter((c) => wanted.includes(c.skill)), ...CHALLENGES.filter((c) => !wanted.includes(c.skill) && c.field === 'all')];
  const rest = CHALLENGES.filter((c) => !pool.includes(c));
  const chosen = [...pool, ...rest].slice(0, 5);
  return { questions: chosen.map((c) => ({ skill: c.skill, q: c.question, code: c.code || '', options: c.options, answer: c.answer, explain: c.explain })) };
}

function interviewQuestions({ mode, name = 'there', title = 'this role', manager = 'the hiring manager', company = 'our team' }) {
  if (mode === 'culture')
    return {
      greeting: `Hi ${name}, I'm ${manager} from ${company}. Congrats on making the final round! This is a relaxed chat about how you like to work.`,
      questions: [
        'What kind of team do you do your best work in, and why?',
        'Tell me about a time you got feedback that was hard to hear. What did you do with it?',
        `What would make you excited to come to work as our ${title} on a Monday morning?`,
      ],
      closing: 'Thanks so much. You’ll hear back from us very soon, and on LockedIn that’s a promise.',
    };
  return {
    greeting: `Hi ${name}! I'm Ava, LockedIn's AI interviewer. Three quick questions about how you communicate. Answer out loud, just like a real conversation.`,
    questions: [
      `Tell me a bit about yourself, and what caught your eye about the ${title} role.`,
      'Describe a time you explained something complicated to someone without your background. How did you make sure they got it?',
      'Tell me about a disagreement with a teammate or a customer. What happened, and how did you handle it?',
    ],
    closing: 'That’s a wrap! Your answers go straight to the employer, ranked fairly against everyone else.',
  };
}

function interviewAck({ answer = '' }) {
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  if (words < 12) return { reply: 'Thanks. When you can, add a specific example. It really helps.' };
  return { reply: pick(['Thanks, that was a really clear example.', 'Got it. I like how you walked through that step by step.', 'Great detail, thank you.', 'Love that. Thanks for being specific.'], words) };
}

function interviewScore({ qa = [] }) {
  const STRUCT = /\b(first|then|after|because|so that|result|learned|for example|situation|in the end|which meant|i decided|we decided)\b/gi;
  const FILLER = /\b(um+|uh+|like,|you know|kind of|sort of)\b/gi;
  const parts = qa.map(({ a = '' }) => {
    const words = a.trim().split(/\s+/).filter(Boolean).length;
    const length = words === 0 ? 0 : words < 25 ? 15 : words < 50 ? 28 : words <= 220 ? 40 : 32;
    const structure = Math.min(30, (a.match(STRUCT) || []).length * 7);
    const specifics = Math.min(15, (a.match(/\d+/g) || []).length * 5 + (/\b(i|we) (built|led|fixed|helped|shipped|explained|asked)\b/i.test(a) ? 6 : 0));
    const filler = Math.min(12, (a.match(FILLER) || []).length * 3);
    return { words, length, structure, specifics, filler };
  });
  const avg = (f) => (parts.length ? parts.reduce((n, p) => n + f(p), 0) / parts.length : 0);
  const clarity = Math.round(Math.max(30, Math.min(97, 45 + avg((p) => p.length) - avg((p) => p.filler))));
  const structure = Math.round(Math.max(30, Math.min(97, 45 + avg((p) => p.structure) * 1.6)));
  const confidence = Math.round(Math.max(30, Math.min(97, 50 + avg((p) => p.specifics) * 2 + avg((p) => Math.min(p.words, 150)) / 10)));
  const score = Math.round(clarity * 0.4 + structure * 0.35 + confidence * 0.25);
  const best = qa.reduce((b, x) => ((x.a || '').length > (b.a || '').length ? x : b), qa[0] || { a: '' });
  return {
    score,
    clarity,
    structure,
    confidence,
    feedback:
      structure < 60
        ? 'Clear and genuine. Next time, try a simple structure: the situation, what you did, and what happened as a result.'
        : 'Well structured and easy to follow. Adding one concrete number or outcome per story would make it even stronger.',
    highlight: (best.a || '').split(/[.!?]/)[0].slice(0, 120) || 'Showed up and gave it a real go.',
  };
}

function resumeReview({ resume = {}, skills = {}, stage = '', target = '', gaps = [] }) {
  const exp = resume.experience || [];
  const bullets = exp.flatMap((e) => e.bullets || []);
  const withNumbers = bullets.filter((b) => /\d/.test(b)).length;
  let score = 45;
  if ((resume.summary || '').length > 100) score += 10;
  if (resume.headline) score += 5;
  score += Math.min(20, exp.length * 10);
  score += Math.min(10, withNumbers * 5);
  if (resume.education) score += 5;
  const verified = Object.values(skills).filter((v) => v >= 3).length;
  score += Math.min(5, verified * 2);
  score = Math.min(96, score);
  const strengths = [];
  if (verified) strengths.push(`${verified} verified skill${verified > 1 ? 's' : ''} at L3+, backed by daily practice, not self-claims`);
  if (exp.length) strengths.push(`Real experience listed (${exp.length} role${exp.length > 1 ? 's' : ''})`);
  if (resume.education) strengths.push('Education is clear and easy to scan');
  if (!strengths.length) strengths.push('A clean start: plenty of room to tell your story');
  const improvements = [];
  if ((resume.summary || '').length < 100) improvements.push({ issue: 'Your summary is short', fix: 'Write 2 sentences: who you are + the one result you’re proudest of + what you want next.' });
  if (withNumbers < bullets.length || !bullets.length) improvements.push({ issue: 'Bullets without numbers', fix: 'Turn “Helped customers” into “Resolved 40+ customer issues a week with a 95% satisfaction score.”' });
  if (exp.length < 2) improvements.push({ issue: 'Only one experience', fix: 'Add a project, volunteer role, or school work. Anything where you shipped something real counts.' });
  improvements.push({ issue: 'Headline is generic', fix: `Lead with your target: “Aspiring ${target || 'professional'} · ${Object.keys(skills).filter((k) => skills[k] >= 2).slice(0, 2).join(' · ')}”` });
  return {
    score,
    summary: score >= 80 ? 'Strong resume. A few tweaks and it’s interview-ready.' : score >= 65 ? 'Solid foundation. Numbers and a sharper summary will make it pop.' : 'Good start. Let’s add proof of what you can do.',
    strengths: strengths.slice(0, 3),
    improvements: improvements.slice(0, 3),
    careerLinks: (gaps.length ? gaps : [{ skill: 'Communication', need: 3 }]).slice(0, 2).map((g) => ({
      text: `Your long-term goal (${target}) needs ${g.skill} L${g.need}. A resume project that shows ${g.skill} proves it to employers before the test.`,
      goal: `Build a project that proves ${g.skill}`,
    })),
  };
}

function rankNotes({ candidates = [] }) {
  const notes = {};
  for (const c of candidates) {
    const parts = [['test', c.test], ['interview', c.interview], ['fit', c.fit]].sort((a, b) => b[1] - a[1]);
    const label = { test: 'proficiency test', interview: 'communication', fit: 'skills and culture fit' };
    notes[c.id] = `Strongest on ${label[parts[0][0]]} (${parts[0][1]}); ${parts[2][1] < 60 ? `${label[parts[2][0]]} is the weak spot` : 'solid across the board'}.`;
  }
  return { notes };
}

/** Built-in resume reader: finds the usual sections (summary, experience, education) by their headings. */
function resumeParse({ text = '' }) {
  const lines = String(text).split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const HEAD = { summary: /^(summary|profile|about( me)?|objective|professional summary)\b/i, experience: /^(work |professional |relevant )?(experience|employment|work history)\b/i, education: /^(education|academics?)\b/i, other: /^(skills|technical skills|projects|certifications?|awards|volunteer(ing)?|interests|references|languages)\b/i };
  const isContact = (l) => /@|https?:|linkedin|github|\+?\d[\d\s().-]{7,}/i.test(l);
  const DATE = /((19|20)\d{2}|present|current|now)/i;
  const sections = { top: [], summary: [], experience: [], education: [], other: [] };
  let cur = 'top';
  for (const l of lines) {
    const h = Object.entries(HEAD).find(([, re]) => re.test(l) && l.length < 40);
    if (h) {
      cur = h[0];
      const rest = l.replace(HEAD[h[0]], '').replace(/^[:\s-]+/, '');
      if (rest) sections[cur].push(rest);
      continue;
    }
    sections[cur].push(l);
  }
  const top = sections.top.filter((l) => !isContact(l));
  const name = top[0] && top[0].split(' ').length <= 4 && !DATE.test(top[0]) ? top[0] : '';
  let headline = top.find((l, i) => i > 0 && l.length < 80 && !DATE.test(l)) || '';
  const summary = (sections.summary.length ? sections.summary : top.slice(name ? 2 : 1).filter((l) => l.length > 60)).join(' ').slice(0, 600);

  // Experience: a line with a date (or "Title at/— Company") starts a role; bullet lines and sentences belong to it.
  const experience = [];
  let role = null;
  const bullet = /^[•\-*▪●◦–]\s*/;
  const RANGE = /((?:[A-Za-z]{3,9}\.?\s)?(?:19|20)\d{2})\s*(?:[-–—]|to)\s*((?:[A-Za-z]{3,9}\.?\s)?(?:(?:19|20)\d{2}|present|current|now))/i;
  const tidy = (y) => y.replace(/\s*(?:[-–—]|to)\s*/i, '–').replace(/present|current/i, 'now');
  for (const l of sections.experience) {
    if (bullet.test(l) && role) {
      role.bullets.push(l.replace(bullet, ''));
      continue;
    }
    const years = (l.match(RANGE) || [])[0];
    const bare = l.replace(years || '', '').replace(/[|·,–—-]\s*$/, '').trim();
    if (years && !bare) {
      if (role && !role.years) role.years = tidy(years); // dates on their own line belong to the role above
      continue;
    }
    const short = bare.length < 80 && !/\.$/.test(bare);
    if (years || !role || (role.bullets.length && short)) {
      const [title, company = ''] = bare.split(/\s+(?:at|@)\s+|\s*[|·–—]\s*|,\s+/);
      role = { title: title || 'Role', company, years: years ? tidy(years) : '', bullets: [] };
      experience.push(role);
    } else if (!role.company && short && bare.length < 60) role.company = bare;
    else role.bullets.push(l);
  }
  experience.forEach((e) => (e.bullets = e.bullets.slice(0, 4)));
  if (!headline && experience[0]) headline = experience[0].title + (experience[0].company ? ` · ${experience[0].company}` : '');
  const ed = sections.education;
  const edYears = ed[1] && RANGE.test(ed[1]) && ed[1].replace(RANGE, '').trim() === '' ? ` (${tidy(ed[1].match(RANGE)[0])})` : ed[1] ? `, ${ed[1]}` : '';
  const education = ((ed[0] || '') + (ed[0] ? edYears : '')).slice(0, 140);
  return { name, headline, summary, education, experience: experience.slice(0, 5) };
}

/** Built-in job agent: the browser already scored every job's chance; keep the best that fit the ask. */
function jobAgent({ goal = '', candidates = [] }) {
  const picks = [...candidates].sort((a, b) => b.chance - a.chance).slice(0, 6);
  const high = picks.filter((c) => c.chance >= 70).length;
  return {
    summary: picks.length
      ? `I checked ${candidates.length} jobs${goal ? ' against what you asked for' : ''}. ${high ? `${high} look like strong chances` : 'These are your best shots right now'}, best first.`
      : 'I couldn’t find jobs that match yet. Try a broader request.',
    picks: picks.map((c) => ({ id: c.id, chance: c.chance, why: c.why, tip: c.tip })),
  };
}

/** "Aspiring Junior Developer" -> "I’m an aspiring junior developer. " (keeps acronyms like UX, SQL as they are). */
function headlineLine(h) {
  if (!h) return '';
  const text = h.replace(/^(a|an|i am|i'm)\s+/i, '').split(/\s*[·|]\s*/)[0].trim();
  const lower = text.replace(/\b([A-Z])([a-z]+)\b/g, (w) => w.toLowerCase());
  return `I’m ${/^[aeiou]/i.test(lower) ? 'an' : 'a'} ${lower}. `;
}

/** Built-in application packet from the person's own resume. */
function applyPacket({ job = {}, person = {} }) {
  const first = (person.name || 'Me').split(' ')[0];
  const top = (person.skills || []).slice(0, 3);
  const exp = (person.experience || [])[0];
  const company = job.company || 'your team';
  const note = [
    `Hi ${company} team,`,
    `I’m applying for the ${job.title} role. ${headlineLine(person.headline)}This role lines up with what I do best: ${top.join(', ') || 'learning fast and following through'}.`,
    exp ? `Most recently I worked as ${/^[aeiou]/i.test(exp.title) ? 'an' : 'a'} ${exp.title}${exp.company ? ` at ${exp.company}` : ''}${exp.bullets?.[0] ? `, where I ${exp.bullets[0].replace(/^[A-Z]/, (c) => c.toLowerCase()).replace(/\.$/, '')}` : ''}.` : 'I build my skills every day on LockedIn, where my skill levels are verified by daily practice rather than self-reported.',
    `I’d love to bring that to ${company}. Thanks for your time. I’d be glad to chat whenever suits you.`,
    first,
  ].join('\n\n');
  return {
    coverNote: note,
    highlights: [
      ...(exp ? [`${exp.title}${exp.company ? `, ${exp.company}` : ''}${exp.years ? ` (${exp.years})` : ''}`] : []),
      ...top.map((s) => `Verified ${s} on LockedIn`),
    ].slice(0, 3),
    questions: [`Why do you want to work at ${company}?`, `Tell me about a time you used ${top[0] || 'a key skill'} to solve a real problem.`],
  };
}

export const FALLBACK = { soulSearch, dreamJob, dreamFollowUp, jobAgent, applyPacket, test, interviewQuestions, interviewAck, interviewScore, resumeReview, rankNotes, resumeParse };
export { SKILLS, FIELDS };
