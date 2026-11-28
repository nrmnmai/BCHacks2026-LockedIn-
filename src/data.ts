// Mock data for the demo. Swap for a real backend (Supabase/Firebase) after the hackathon.

export type Skill = 'Algorithms' | 'React' | 'SQL' | 'Python' | 'System Design' | 'Communication';
export type Trait = 'Collaboration' | 'Independence' | 'Pace' | 'Structure';

export const ALL_SKILLS: Skill[] = ['Algorithms', 'React', 'SQL', 'Python', 'System Design', 'Communication'];
export const ALL_TRAITS: Trait[] = ['Collaboration', 'Independence', 'Pace', 'Structure'];

export const TRAIT_HINTS: Record<Trait, [string, string]> = {
  Collaboration: ['Heads-down solo', 'Pair on everything'],
  Independence: ['Clear direction please', 'Give me the problem'],
  Pace: ['Steady and careful', 'Move fast, ship daily'],
  Structure: ['Figure it out as we go', 'Process and planning'],
};

export type Challenge = {
  id: string;
  skill: Skill;
  title: string;
  question: string;
  code?: string;
  options: string[];
  answer: number;
  explain: string;
  xp: number;
};

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1',
    skill: 'Algorithms',
    title: 'Two Sum, but think',
    question: 'You need to find two numbers in an unsorted array that add to a target. Best time complexity?',
    options: ['O(n^2) nested loops', 'O(n) with a hash map', 'O(n log n) with binary search only', 'O(1)'],
    answer: 1,
    explain: 'Store each seen number in a hash map. For each x, check if (target - x) is already there. One pass.',
    xp: 30,
  },
  {
    id: 'c2',
    skill: 'SQL',
    title: 'Who has no orders?',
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
    xp: 30,
  },
  {
    id: 'c3',
    skill: 'React',
    title: 'Why is my state stale?',
    question: 'What does this print after one click?',
    code: 'const [n, setN] = useState(0);\nconst onClick = () => {\n  setN(n + 1);\n  setN(n + 1);\n  console.log(n);\n};',
    options: ['2 on screen, logs 2', '1 on screen, logs 0', '2 on screen, logs 0', '1 on screen, logs 1'],
    answer: 1,
    explain: 'Both calls use the same stale n (0), so n becomes 1. Use setN(p => p + 1) to chain updates.',
    xp: 30,
  },
  {
    id: 'c4',
    skill: 'Python',
    title: 'Mutable default trap',
    question: 'What does the second call return?',
    code: 'def add(x, bucket=[]):\n    bucket.append(x)\n    return bucket\n\nadd(1)\nadd(2)',
    options: ['[2]', '[1, 2]', '[1]', 'Error'],
    answer: 1,
    explain: 'The default list is created once and shared across calls. Use bucket=None and create inside.',
    xp: 30,
  },
  {
    id: 'c5',
    skill: 'System Design',
    title: 'Scale the read path',
    question: 'A profile page is read 1000x more than it is written. First move?',
    options: ['Shard the database immediately', 'Add a cache in front of reads', 'Rewrite in a faster language', 'Add more write replicas'],
    answer: 1,
    explain: 'Read-heavy and rarely changing is the textbook case for caching before heavier changes.',
    xp: 30,
  },
  {
    id: 'c6',
    skill: 'Communication',
    title: 'Tell me about a failure',
    question: 'An interviewer asks about a project that failed. Strongest structure?',
    options: [
      'Blame the team and move on quickly',
      'Say you have never failed',
      'Context, what went wrong, your part, what you changed after',
      'Talk only about the technical stack',
    ],
    answer: 2,
    explain: 'Own your part and show the lesson. Interviewers are testing self-awareness more than the failure.',
    xp: 30,
  },
];

export type Job = {
  id: string;
  company: string;
  logo: string;
  role: string;
  location: string;
  pay: string;
  blurb: string;
  skills: Partial<Record<Skill, number>>; // required level 1-5
  traits: Partial<Record<Trait, number>>; // team culture 1-5
  perk: string;
};

export const JOBS: Job[] = [
  {
    id: 'j1',
    company: 'Northwind Labs',
    logo: '🧭',
    role: 'Frontend Engineer',
    location: 'Vancouver · Hybrid',
    pay: '$95-120k',
    blurb: 'Small team shipping a logistics dashboard used by 40 warehouses.',
    skills: { React: 4, Algorithms: 2, Communication: 3 },
    traits: { Collaboration: 4, Pace: 4, Independence: 3, Structure: 2 },
    perk: 'Replies to every applicant within 5 days',
  },
  {
    id: 'j2',
    company: 'Basalt Data',
    logo: '🪨',
    role: 'Data Engineer',
    location: 'Remote (PST)',
    pay: '$105-135k',
    blurb: 'Build pipelines for a climate analytics startup. Lots of ownership.',
    skills: { SQL: 4, Python: 4, 'System Design': 3 },
    traits: { Collaboration: 2, Pace: 3, Independence: 5, Structure: 4 },
    perk: 'Take-home paid at $200',
  },
  {
    id: 'j3',
    company: 'Parallel Health',
    logo: '💠',
    role: 'Full-Stack Developer',
    location: 'Toronto · On-site',
    pay: '$100-125k',
    blurb: 'Patient scheduling tools. Calm pace, strong mentorship, real impact.',
    skills: { React: 3, SQL: 3, Python: 2, Communication: 4 },
    traits: { Collaboration: 5, Pace: 2, Independence: 2, Structure: 5 },
    perk: 'Structured 90-day onboarding',
  },
  {
    id: 'j4',
    company: 'Quokka Games',
    logo: '🦘',
    role: 'Gameplay Programmer',
    location: 'Montreal · Hybrid',
    pay: '$85-110k',
    blurb: 'Indie studio, weekly playtests, fast iteration on a co-op puzzler.',
    skills: { Algorithms: 4, Python: 2, Communication: 3 },
    traits: { Collaboration: 4, Pace: 5, Independence: 3, Structure: 1 },
    perk: 'Four-day weeks after launch',
  },
];

export const LEVEL_XP = 150;
