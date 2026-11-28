import { Job, Skill, Trait } from './data';

export type Profile = {
  skills: Record<Skill, number>; // 0-5
  traits: Record<Trait, number>; // 1-5
};

export type MatchResult = {
  score: number; // 0-100
  skillScore: number;
  cultureScore: number;
  strengths: string[];
  gaps: { skill: Skill; need: number; have: number }[];
};

/** Skills count 65%, culture/personality fit counts 35%. */
export function matchJob(p: Profile, job: Job): MatchResult {
  const req = Object.entries(job.skills) as [Skill, number][];
  let got = 0;
  let total = 0;
  const strengths: string[] = [];
  const gaps: MatchResult['gaps'] = [];
  for (const [skill, need] of req) {
    const have = p.skills[skill] ?? 0;
    got += Math.min(have, need);
    total += need;
    if (have >= need) strengths.push(`${skill} (L${have}, needs L${need})`);
    else gaps.push({ skill, need, have });
  }
  const skillScore = total ? got / total : 1;

  const tr = Object.entries(job.traits) as [Trait, number][];
  let dist = 0;
  for (const [t, want] of tr) dist += Math.abs((p.traits[t] ?? 3) - want);
  const cultureScore = tr.length ? 1 - dist / (tr.length * 4) : 1;

  const score = Math.round((skillScore * 0.65 + cultureScore * 0.35) * 100);
  return {
    score,
    skillScore: Math.round(skillScore * 100),
    cultureScore: Math.round(cultureScore * 100),
    strengths,
    gaps,
  };
}
