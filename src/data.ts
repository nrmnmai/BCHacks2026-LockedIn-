// Mock data for the demo. Swap for a real backend (Supabase/Firebase) after the hackathon.

export const SKILLS = [
  'Communication',
  'Problem Solving',
  'Customer Service',
  'Sales',
  'Patient Care',
  'Project Management',
  'Data Analysis',
  'Coding',
  'Design',
  'Writing',
  'Leadership',
  'Safety & Trades',
] as const;
export type Skill = (typeof SKILLS)[number];

export const TRAITS = ['Collaboration', 'Independence', 'Pace', 'Structure'] as const;
export type Trait = (typeof TRAITS)[number];

export const TRAIT_HINTS: Record<Trait, [string, string]> = {
  Collaboration: ['Heads-down solo', 'Team on everything'],
  Independence: ['Clear direction please', 'Give me the problem'],
  Pace: ['Steady and careful', 'Fast and fluid'],
  Structure: ['Figure it out as we go', 'Process and planning'],
};

export type FieldId = 'tech' | 'health' | 'business' | 'creative' | 'trades';

export const FIELDS: { id: FieldId; name: string; emoji: string; query: string; skills: Skill[] }[] = [
  { id: 'tech', name: 'Tech', emoji: '💻', query: 'software developer', skills: ['Coding', 'Data Analysis', 'Problem Solving', 'Communication'] },
  { id: 'health', name: 'Healthcare', emoji: '🩺', query: 'nurse', skills: ['Patient Care', 'Communication', 'Safety & Trades', 'Problem Solving'] },
  { id: 'business', name: 'Business & Sales', emoji: '📈', query: 'sales manager', skills: ['Sales', 'Project Management', 'Customer Service', 'Leadership', 'Data Analysis'] },
  { id: 'creative', name: 'Creative', emoji: '🎨', query: 'graphic designer', skills: ['Design', 'Writing', 'Communication', 'Project Management'] },
  { id: 'trades', name: 'Trades & Service', emoji: '🔧', query: 'electrician', skills: ['Safety & Trades', 'Customer Service', 'Problem Solving', 'Leadership'] },
];

export const fieldOf = (id: FieldId) => FIELDS.find((f) => f.id === id)!;

export type Challenge = {
  id: string;
  field: FieldId | 'all';
  skill: Skill;
  title: string;
  question: string;
  code?: string;
  options: string[];
  answer: number;
  explain: string;
  xp: number;
};

const ch = (c: Omit<Challenge, 'xp'>): Challenge => ({ ...c, xp: 30 });

export const CHALLENGES: Challenge[] = [
  // ---- Tech
  ch({
    id: 't1', field: 'tech', skill: 'Coding', title: 'Two Sum, but think',
    question: 'Find two numbers in an unsorted array that add to a target. Best time complexity?',
    options: ['O(n^2) nested loops', 'O(n) with a hash map', 'O(n log n) binary search only', 'O(1)'],
    answer: 1,
    explain: 'Store each seen number in a hash map. For each x, check if (target - x) is already there. One pass.',
  }),
  ch({
    id: 't2', field: 'tech', skill: 'Data Analysis', title: 'Who has no orders?',
    question: 'Find all customers who have never placed an order. Which query is correct?',
    code: 'customers(id, name)\norders(id, customer_id)',
    options: [
      'SELECT * FROM customers JOIN orders ON id = customer_id',
      'SELECT c.* FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL',
      'SELECT * FROM orders WHERE customer_id IS NULL',
      'SELECT COUNT(*) FROM customers',
    ],
    answer: 1,
    explain: 'LEFT JOIN keeps every customer; rows with no matching order have NULL order columns.',
  }),
  ch({
    id: 't3', field: 'tech', skill: 'Coding', title: 'Why is my state stale?',
    question: 'What happens after one click?',
    code: 'const [n, setN] = useState(0);\nconst onClick = () => {\n  setN(n + 1);\n  setN(n + 1);\n};',
    options: ['n becomes 2', 'n becomes 1', 'n stays 0', 'It throws an error'],
    answer: 1,
    explain: 'Both calls use the same stale n (0), so n becomes 1. Use setN(p => p + 1) to chain updates.',
  }),
  // ---- Healthcare
  ch({
    id: 'h1', field: 'health', skill: 'Patient Care', title: 'Before any medication',
    question: 'Which set of checks do you confirm before giving a medication?',
    options: ['Right patient, drug, dose, route, time', 'Patient room number only', 'Drug name and price', 'Whatever the last shift did'],
    answer: 0,
    explain: 'The "rights" of medication administration protect against the most common errors. Verify them every time.',
  }),
  ch({
    id: 'h2', field: 'health', skill: 'Safety & Trades', title: 'Stop the spread',
    question: 'Single most effective way to prevent spreading infection between patients?',
    options: ['Wearing a mask in the hallway', 'Hand hygiene before and after contact', 'Opening the windows', 'Wiping the chart'],
    answer: 1,
    explain: 'Hand hygiene is the most effective, lowest-cost infection-control step in clinical settings.',
  }),
  ch({
    id: 'h3', field: 'health', skill: 'Communication', title: 'An anxious family member',
    question: 'A patient\'s relative is upset and asking repeated questions. Best first move?',
    options: ['Tell them to wait outside', 'Acknowledge their worry, then give clear, simple information', 'Give them the full chart', 'Avoid them until rounds'],
    answer: 1,
    explain: 'Naming the emotion lowers tension. Then give short, clear facts and a next step they can expect.',
  }),
  // ---- Business
  ch({
    id: 'b1', field: 'business', skill: 'Sales', title: '"It is too expensive"',
    question: 'A prospect says your price is too high. Strongest response?',
    options: ['Offer a discount immediately', 'Ask what they are comparing it against and what the problem costs them today', 'Say your competitors are worse', 'End the call'],
    answer: 1,
    explain: 'Price objections usually hide a value gap. Questions reveal the real comparison and let you reframe value.',
  }),
  ch({
    id: 'b2', field: 'business', skill: 'Project Management', title: 'The slipping deadline',
    question: 'Your project is two weeks behind. First move?',
    options: ['Work the team overtime silently', 'Identify the critical path, then re-scope or re-plan with stakeholders', 'Hide it until launch week', 'Add more people to everything'],
    answer: 1,
    explain: 'Be transparent early. Find what actually drives the date and agree trade-offs on scope, time, or resources.',
  }),
  ch({
    id: 'b3', field: 'business', skill: 'Data Analysis', title: 'Conversion math',
    question: '1,000 people visit your page and 50 sign up. What is the conversion rate?',
    options: ['50%', '5%', '0.5%', '20%'],
    answer: 1,
    explain: '50 / 1000 = 5%. Always divide outcomes by the total number of opportunities.',
  }),
  ch({
    id: 'b4', field: 'business', skill: 'Leadership', title: 'Feedback that lands',
    question: 'A team member keeps missing deadlines. Best approach?',
    options: ['Mention it in the group chat', 'Private, specific feedback about the impact, then agree on a plan', 'Wait for the annual review', 'Quietly redo their work'],
    answer: 1,
    explain: 'Specific, private, and forward-looking feedback changes behavior without damaging trust.',
  }),
  // ---- Creative
  ch({
    id: 'c1', field: 'creative', skill: 'Design', title: 'Nobody clicks the button',
    question: 'Users keep missing your main call-to-action. Best first fix?',
    options: ['Make it blend in so it looks clean', 'Increase its contrast and size relative to nearby elements', 'Add five more buttons', 'Change the font to something fancy'],
    answer: 1,
    explain: 'Visual hierarchy: the most important action should be the most visually distinct thing on the screen.',
  }),
  ch({
    id: 'c2', field: 'creative', skill: 'Writing', title: 'Pick the headline',
    question: 'Which headline is strongest for a meal-prep service?',
    options: ['Welcome to our site', 'Great food for everyone', 'Healthy dinners in 15 minutes, delivered Sunday', 'Meals and more'],
    answer: 2,
    explain: 'Specific benefits beat vague claims: who it is for, what they get, and how fast.',
  }),
  ch({
    id: 'c3', field: 'creative', skill: 'Project Management', title: 'The shifting brief',
    question: 'A client keeps changing the requirements mid-project. Best response?',
    options: ['Absorb every change silently', 'Write down the scope and handle changes through a change request', 'Refuse all changes', 'Finish and hope they like it'],
    answer: 1,
    explain: 'A written scope lets you say yes to changes while resetting time and cost transparently.',
  }),
  // ---- Trades
  ch({
    id: 'r1', field: 'trades', skill: 'Safety & Trades', title: 'Before touching the panel',
    question: 'Before working on electrical equipment, what must you do?',
    options: ['Check that it looks off', 'De-energize it, lock it out, and verify with a tester', 'Wear rubber gloves only', 'Work quickly'],
    answer: 1,
    explain: 'Lockout/tagout plus verification is the core rule: never assume a circuit is dead.',
  }),
  ch({
    id: 'r2', field: 'trades', skill: 'Customer Service', title: 'Running late',
    question: 'A customer is angry that your job is delayed. Best response?',
    options: ['Blame traffic and leave', 'Apologize, explain briefly, and give a realistic new time you will keep', 'Promise it will be done in an hour', 'Ignore the call'],
    answer: 1,
    explain: 'People forgive delays; they do not forgive broken promises. Give an honest time and hit it.',
  }),
  ch({
    id: 'r3', field: 'trades', skill: 'Problem Solving', title: 'The flickering circuit',
    question: 'Lights flicker on only one circuit in a house. Most likely cause?',
    options: ['The whole grid is failing', 'A loose connection on that circuit', 'Too many windows', 'The meter is too new'],
    answer: 1,
    explain: 'Isolating to one circuit points to something local, and a loose connection is the classic culprit.',
  }),
  // ---- Everyone
  ch({
    id: 'a1', field: 'all', skill: 'Communication', title: 'Tell me about a failure',
    question: 'An interviewer asks about something that went wrong. Strongest structure?',
    options: [
      'Blame the team and move on quickly',
      'Say you have never failed',
      'Context, what went wrong, your part, what you changed after',
      'Talk only about tools',
    ],
    answer: 2,
    explain: 'Own your part and show the lesson. Interviewers test self-awareness more than the failure itself.',
  }),
  ch({
    id: 'a2', field: 'all', skill: 'Problem Solving', title: 'You do not know the answer',
    question: 'In an interview you hit a question you cannot answer. Best move?',
    options: ['Guess confidently', 'Think aloud, state assumptions, and work toward an answer', 'Say "I don\'t know" and stop', 'Change the subject'],
    answer: 1,
    explain: 'They are hiring your thinking process. Showing it beats a lucky guess.',
  }),
];

export type Person = {
  skills: Record<Skill, number>;
  traits: Record<Trait, number>;
};

export const zeroSkills = (): Record<Skill, number> =>
  Object.fromEntries(SKILLS.map((s) => [s, 0])) as Record<Skill, number>;

export const sk = (p: Partial<Record<Skill, number>>): Record<Skill, number> => ({ ...zeroSkills(), ...p });

export const baseSkills = (field: FieldId): Record<Skill, number> => {
  const out = zeroSkills();
  for (const s of fieldOf(field).skills) out[s] = 2;
  out.Communication = Math.max(out.Communication, 1.5);
  return out;
};

export type Business = {
  id: string;
  name: string;
  logo: string;
  location: string;
  about: string;
  field: FieldId;
  traits: Record<Trait, number>;
  perk: string;
  verified: boolean; // seeded demo businesses vs one created in the app
};

export type Role = {
  id: string;
  businessId: string;
  title: string;
  pay: string;
  blurb: string;
  skills: Partial<Record<Skill, number>>;
};

const tr = (Collaboration: number, Independence: number, Pace: number, Structure: number) => ({
  Collaboration, Independence, Pace, Structure,
});

export const BUSINESSES: Business[] = [
  { id: 'b1', name: 'Northwind Labs', logo: '🧭', location: 'Vancouver · Hybrid', field: 'tech', traits: tr(4, 3, 4, 2), perk: 'Replies to every applicant within 5 days', about: 'Small team shipping a logistics dashboard used by 40 warehouses.', verified: true },
  { id: 'b2', name: 'Parallel Health', logo: '💠', location: 'Toronto · On-site', field: 'health', traits: tr(5, 2, 2, 5), perk: 'Structured 90-day onboarding', about: 'Community clinic network. Calm pace, strong mentorship, real impact.', verified: true },
  { id: 'b3', name: 'Basalt Retail Group', logo: '🪨', location: 'Calgary · Hybrid', field: 'business', traits: tr(3, 4, 4, 3), perk: 'Transparent commission plan', about: 'Regional retail supplier growing fast with a coaching-first sales team.', verified: true },
  { id: 'b4', name: 'Quokka Studio', logo: '🦘', location: 'Montreal · Hybrid', field: 'creative', traits: tr(4, 3, 5, 1), perk: 'Four-day weeks after launch', about: 'Indie brand studio. Weekly critiques, fast iteration, small client list.', verified: true },
  { id: 'b5', name: 'Ridgeline Electric', logo: '⚡', location: 'Surrey · On-site', field: 'trades', traits: tr(4, 2, 3, 4), perk: 'Paid apprenticeship hours', about: 'Residential electricians. Safety first, mentor on every job site.', verified: true },
  { id: 'b6', name: 'Maple Ops', logo: '🍁', location: 'Remote (Canada)', field: 'business', traits: tr(3, 4, 3, 5), perk: 'Flexible hours', about: 'Operations consultancy that runs projects for growing nonprofits.', verified: true },
];

export const ROLES: Role[] = [
  { id: 'r1', businessId: 'b1', title: 'Frontend Engineer', pay: '$95-120k', blurb: 'Own the dashboard UI used daily by warehouse leads.', skills: { Coding: 4, 'Problem Solving': 3, Communication: 3 } },
  { id: 'r2', businessId: 'b2', title: 'Registered Nurse', pay: '$80-105k', blurb: 'Front-line patient care in a mentorship-heavy clinic.', skills: { 'Patient Care': 4, Communication: 4, 'Safety & Trades': 3 } },
  { id: 'r3', businessId: 'b3', title: 'Account Executive', pay: '$70-90k + commission', blurb: 'Close new accounts with a team that coaches daily.', skills: { Sales: 4, Communication: 3, 'Customer Service': 3 } },
  { id: 'r4', businessId: 'b4', title: 'Brand Designer', pay: '$65-85k', blurb: 'Identity and campaign work for early-stage brands.', skills: { Design: 4, Writing: 2, Communication: 3 } },
  { id: 'r5', businessId: 'b5', title: 'Apprentice Electrician', pay: '$24-30/hr', blurb: 'Learn the trade on residential jobs with a licensed mentor.', skills: { 'Safety & Trades': 3, 'Customer Service': 3, 'Problem Solving': 3 } },
  { id: 'r6', businessId: 'b6', title: 'Project Coordinator', pay: '$60-75k', blurb: 'Keep nonprofit projects on time and everyone informed.', skills: { 'Project Management': 3, Communication: 4, Leadership: 2 } },
];

export type Candidate = Person & { id: string; name: string; headline: string; field: FieldId };

// Demo pool of "open to work" people that businesses can reach out to.
export const POOL: Candidate[] = [
  { id: 'p1', name: 'Aisha K.', headline: 'Front-end dev, 2 yrs, loves design systems', field: 'tech', skills: sk({ Coding: 4, 'Problem Solving': 3, Communication: 3, Design: 2 }), traits: tr(4, 3, 4, 2) },
  { id: 'p2', name: 'Marcus T.', headline: 'ER nurse looking for a calmer clinic', field: 'health', skills: sk({ 'Patient Care': 4.5, Communication: 4, 'Safety & Trades': 3.5 }), traits: tr(5, 2, 2, 4) },
  { id: 'p3', name: 'Priya S.', headline: 'Retail sales lead, top 5% in region', field: 'business', skills: sk({ Sales: 4.5, 'Customer Service': 4, Communication: 3.5, Leadership: 2 }), traits: tr(3, 4, 5, 3) },
  { id: 'p4', name: 'Jonas L.', headline: 'Self-taught designer with a strong portfolio', field: 'creative', skills: sk({ Design: 4, Writing: 3, Communication: 3, 'Project Management': 2 }), traits: tr(4, 3, 5, 1) },
  { id: 'p5', name: 'Dani R.', headline: 'First-year apprentice, safety-certified', field: 'trades', skills: sk({ 'Safety & Trades': 3.5, 'Customer Service': 3, 'Problem Solving': 3.5 }), traits: tr(4, 2, 3, 4) },
  { id: 'p6', name: 'Lena W.', headline: 'Coordinator for 3 nonprofits, calm under pressure', field: 'business', skills: sk({ 'Project Management': 4, Communication: 4.5, Leadership: 3 }), traits: tr(3, 4, 3, 5) },
];

export const LEVEL_XP = 150;
