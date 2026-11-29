// People, photos, and places for the demo world: candidates, hiring managers, team members.
// Portraits come from randomuser.me (free placeholder photos); covers from picsum.photos (Unsplash photos).
// If a photo can't load (offline), avatars fall back to initials automatically.
import { POOL, BUSINESSES, sk } from './data.js';

export const W = (n) => `https://randomuser.me/api/portraits/women/${n}.jpg`;
export const M = (n) => `https://randomuser.me/api/portraits/men/${n}.jpg`;
// encodeURIComponent leaves ' ( ) unescaped; encode them too, since this URL goes inside a CSS url('...') in a style attribute.
export const cover = (seed, w = 1200, h = 420) => `https://picsum.photos/seed/${encodeURIComponent(seed).replace(/['()]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}/${w}/${h}`;
/** Inline style for a cover photo with a designed gradient underneath (shows if the photo can't load). */
export const coverStyle = (seed, w, h) => `background-image:url('${cover(seed, w, h)}'),linear-gradient(135deg,#1b2a05,#0d1a24 60%,#0a2433)`;

export const PHOTO_CHOICES = [W(12), W(26), W(47), W(65), W(79), M(11), M(22), M(46), M(64), M(85)];
export const INTERVIEWER = { name: 'Ava', title: 'LockedIn AI Interviewer', photo: W(68) };

const tr = (Collaboration, Independence, Pace, Structure) => ({ Collaboration, Independence, Pace, Structure });

// More open-to-work people so searches feel full.
const EXTRA = [
  { id: 'p7', name: 'Mateo G.', headline: 'Full-stack dev, shipped 3 startup MVPs', field: 'tech', skills: sk({ Coding: 4.5, 'Problem Solving': 4, 'Data Analysis': 3, Communication: 3 }), traits: tr(3, 5, 5, 2) },
  { id: 'p8', name: 'Grace O.', headline: 'Data analyst turning messy data into decisions', field: 'tech', skills: sk({ 'Data Analysis': 4.5, Coding: 3, Communication: 4, 'Problem Solving': 4 }), traits: tr(4, 3, 3, 4) },
  { id: 'p9', name: 'Sofia R.', headline: 'Pediatric nurse, bilingual EN/ES', field: 'health', skills: sk({ 'Patient Care': 4, Communication: 5, 'Safety & Trades': 3.5, 'Problem Solving': 3 }), traits: tr(5, 3, 3, 4) },
  { id: 'p10', name: 'Ethan C.', headline: 'B2B account exec who loves a hard close', field: 'business', skills: sk({ Sales: 4, Communication: 4, 'Customer Service': 3.5, 'Data Analysis': 2.5 }), traits: tr(3, 4, 5, 2) },
  { id: 'p11', name: 'Nia B.', headline: 'Product designer, research-first', field: 'creative', skills: sk({ Design: 4.5, Writing: 3.5, Communication: 4, 'Project Management': 3, Coding: 2 }), traits: tr(4, 4, 4, 3) },
  { id: 'p12', name: 'Liam K.', headline: 'Red Seal electrician, 6 yrs residential', field: 'trades', skills: sk({ 'Safety & Trades': 4.5, 'Problem Solving': 4, 'Customer Service': 3.5, Leadership: 3 }), traits: tr(3, 4, 3, 4) },
];

const job = (title, company, years, bullets) => ({ title, company, years, bullets });

/** Photo, location, and resume details for every candidate. */
const DETAILS = {
  p1: { summary: 'Front-end developer who turns messy designs into fast, accessible interfaces. Happiest pairing with designers and shipping weekly.', photo: W(44), city: 'Vancouver', km: 25, remote: true, education: 'BSc Computer Science, UBC', experience: [job('Frontend Developer', 'Pixelcraft', '2024–now', ['Rebuilt the checkout UI in React, cutting load time by 40%', 'Owns the shared design-system components'])] },
  p2: { summary: 'ER nurse with 5 years of triage experience, looking for a calmer clinic where I can spend more time teaching patients and families.', photo: M(36), city: 'Toronto', km: 30, remote: false, education: 'BScN, Toronto Metropolitan University', experience: [job('ER Nurse', 'St. Michael’s Hospital', '2021–now', ['Triage for 30+ patients per shift', 'Precepted 4 new grads'])] },
  p3: { summary: 'Retail sales lead who builds loyal customers, not one-time sales. Coached a team of 6 to top-region numbers two years running.', photo: W(31), city: 'Calgary', km: 40, remote: false, education: 'Diploma, Business Administration, SAIT', experience: [job('Retail Sales Lead', 'Peak Outfitters', '2020–now', ['Top 5% in region for 2 years', 'Coached a team of 6 on upselling'])] },
  p4: { summary: 'Self-taught brand designer with 12 local clients. I love bold identities and quick feedback loops.', photo: M(52), city: 'Montreal', km: 20, remote: true, education: 'Self-taught · Google UX Certificate', experience: [job('Freelance Designer', 'Self-employed', '2022–now', ['Brand identities for 12 local businesses'])] },
  p5: { summary: 'First-year electrical apprentice, safety-certified and eager to learn residential work from a great mentor.', photo: W(57), city: 'Surrey', km: 35, remote: false, education: 'Electrical Foundation, BCIT', experience: [job('Apprentice Electrician', 'Bright Spark Electric', '2025–now', ['Level 1 complete, 900 hours logged'])] },
  p6: { summary: 'Project coordinator who keeps nonprofit programs on time and everyone in the loop. Calm under pressure, big on clear updates.', photo: W(90), city: 'Vancouver', km: 30, remote: true, education: 'BA Communications, SFU', experience: [job('Project Coordinator', 'Harbour Nonprofits', '2021–now', ['Ran 3 programs with budgets up to $400k', 'Weekly stakeholder reports'])] },
  p7: { summary: 'Full-stack developer who loves zero-to-one. Shipped three MVPs to paying users; comfortable owning everything from database to UI.', photo: M(18), city: 'Burnaby', km: 25, remote: true, education: 'Diploma, Computer Systems, BCIT', experience: [job('Full-stack Developer', 'Launchpad Studio', '2022–now', ['Shipped 3 MVPs from zero to paying users'])] },
  p8: { summary: 'Data analyst who turns spreadsheets into decisions. Automated reporting at a health company and explain findings in plain English.', photo: W(21), city: 'Vancouver', km: 20, remote: true, education: 'BSc Statistics, UBC', experience: [job('Data Analyst', 'Coastline Health', '2023–now', ['Automated weekly reports, saving 6 hrs/week'])] },
  p9: { summary: 'Pediatric nurse, bilingual in English and Spanish, known for putting anxious families at ease.', photo: W(9), city: 'Richmond', km: 25, remote: false, education: 'BSN, Kwantlen Polytechnic', experience: [job('Pediatric Nurse', 'BC Children’s Hospital', '2022–now', ['Family education in English and Spanish'])] },
  p10: { summary: 'B2B account executive with 118% of quota last year. I close by solving real problems, not pushing.', photo: M(41), city: 'Vancouver', km: 30, remote: true, education: 'BBA, Simon Fraser University', experience: [job('Account Executive', 'Cloudline SaaS', '2023–now', ['118% of quota in 2025'])] },
  p11: { summary: 'Product designer who starts with research. Led a redesign used by 200k people and loves working closely with engineers.', photo: W(50), city: 'North Vancouver', km: 25, remote: true, education: 'BDes, Emily Carr University', experience: [job('Product Designer', 'Tidepool Apps', '2022–now', ['Led research for a 200k-user app redesign'])] },
  p12: { summary: 'Red Seal electrician with 6 years of residential builds. Lead a 3-person crew and mentor apprentices.', photo: M(60), city: 'Langley', km: 40, remote: false, education: 'Red Seal Electrician', experience: [job('Journeyperson Electrician', 'Valley Power', '2019–now', ['Leads a 3-person crew on residential builds'])] },
};

export const CANDIDATES = [...POOL, ...EXTRA].map((c) => ({ ...c, ...DETAILS[c.id] }));
export const candidateById = (id) => CANDIDATES.find((c) => c.id === id);

/** Location, cover photo, hiring manager and starting team for each demo business. */
export const BIZ_INFO = {
  b1: { city: 'Vancouver', km: 30, remote: true, manager: { name: 'Jordan Lee', role: 'Engineering Manager', photo: M(32) } },
  b2: { city: 'Toronto', km: 30, remote: false, manager: { name: 'Dr. Priya Nair', role: 'Clinical Director', photo: W(15) } },
  b3: { city: 'Calgary', km: 40, remote: false, manager: { name: 'Marcus Webb', role: 'Head of Sales', photo: M(67) } },
  b4: { city: 'Montreal', km: 25, remote: true, manager: { name: 'Camille Roy', role: 'Creative Director', photo: W(38) } },
  b5: { city: 'Surrey', km: 40, remote: false, manager: { name: 'Dave Singh', role: 'Master Electrician', photo: M(55) } },
  b6: { city: 'Vancouver', km: 30, remote: true, manager: { name: 'Hannah Cho', role: 'Operations Lead', photo: W(72) } },
};

export const bizWithInfo = (b) => ({ ...BIZ_INFO[b.id], ...b });
export const DEMO_BUSINESSES = BUSINESSES.map(bizWithInfo);

/** A starter team for a business created in the app. */
export const starterTeam = () => [
  { id: 't1', name: 'Alex Morgan', role: 'Founder & CEO', photo: M(29), hired: false },
  { id: 't2', name: 'Riya Patel', role: 'Operations Manager', photo: W(33), hired: false },
  { id: 't3', name: 'Sam Turner', role: 'Senior Specialist', photo: M(15), hired: false },
];
