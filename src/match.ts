import { Business, Person, Skill, SKILLS, Trait, TRAITS } from './data';

export type Req = Partial<Record<Skill, number>>;

export type MatchResult = {
  score: number; // 0-100
  skillScore: number;
  cultureScore: number | null; // null when the business has no profile
  strengths: string[];
  gaps: { skill: Skill; need: number; have: number }[];
};

export function skillMatch(have: Record<Skill, number>, req: Req) {
  const entries = Object.entries(req) as [Skill, number][];
  let got = 0;
  let total = 0;
  const strengths: string[] = [];
  const gaps: MatchResult['gaps'] = [];
  for (const [skill, need] of entries) {
    const h = have[skill] ?? 0;
    got += Math.min(h, need);
    total += need;
    if (h >= need) strengths.push(`${skill} (L${Math.floor(h)})`);
    else gaps.push({ skill, need, have: h });
  }
  return { ratio: total ? got / total : 1, strengths, gaps };
}

export function cultureMatch(a: Record<Trait, number>, b: Record<Trait, number>) {
  let dist = 0;
  for (const t of TRAITS) dist += Math.abs((a[t] ?? 3) - (b[t] ?? 3));
  return 1 - dist / (TRAITS.length * 4);
}

/** With a business profile: skills 65% + culture 35%. Without: skills only. */
export function matchRole(p: Person, req: Req, biz?: Business | null): MatchResult {
  const sm = skillMatch(p.skills, req);
  const skillScore = Math.round(sm.ratio * 100);
  if (!biz) {
    return { score: skillScore, skillScore, cultureScore: null, strengths: sm.strengths, gaps: sm.gaps };
  }
  const cultureScore = Math.round(cultureMatch(p.traits, biz.traits) * 100);
  return {
    score: Math.round(sm.ratio * 65 + (cultureScore / 100) * 35),
    skillScore,
    cultureScore,
    strengths: sm.strengths,
    gaps: sm.gaps,
  };
}

// --- Inferring skill requirements from an open-market job posting (no business profile) ---

const KEYWORDS: Record<Skill, string[]> = {
  Communication: ['communicat', 'collaborat', 'stakeholder', 'present', 'liaise'],
  'Problem Solving': ['problem', 'troubleshoot', 'analy', 'diagnos', 'solution'],
  'Customer Service': ['customer', 'client', 'service', 'support', 'guest'],
  Sales: ['sales', 'revenue', 'quota', 'prospect', 'account manager', 'business development'],
  'Patient Care': ['patient', 'nursing', 'clinical', 'care', 'medical'],
  'Project Management': ['project', 'schedule', 'coordinat', 'deadline', 'deliverable'],
  'Data Analysis': ['data', 'sql', 'report', 'metrics', 'analytics', 'excel'],
  Coding: ['software', 'developer', 'code', 'javascript', 'python', 'react', 'engineer', 'api'],
  Design: ['design', 'figma', 'adobe', 'brand', 'creative', 'ui', 'ux'],
  Writing: ['writ', 'copy', 'content', 'editor', 'document'],
  Leadership: ['lead', 'manage', 'mentor', 'supervis', 'team'],
  'Safety & Trades': ['safety', 'electric', 'install', 'repair', 'maintenance', 'wiring', 'code compliance'],
};

/** Top 3 skills implied by the text, each assumed to need level 2 (entry level). Heuristic, good enough for a prototype. */
export function inferReq(text: string): Req {
  const t = text.toLowerCase();
  const scored = SKILLS.map((s) => ({ s, n: KEYWORDS[s].filter((k) => t.includes(k)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3);
  const req: Req = {};
  for (const { s } of scored) req[s] = 2;
  return req;
}
