// Matching: the math behind every fit score in LockedIn (LockFit, Perfect Matches, Doomscroll, Browse, Job Agent).
// Pure functions with no DOM access, so they're unit-tested in test/app-logic.test.mjs.
import { SKILLS, TRAITS } from './data.js';
/**
 * How well someone's skill levels cover a role's requirements.
 * Each required level counts once: having Coding 4 for a Coding 3 role earns 3 of 3 (no bonus for extra).
 * @param {Record<string, number>} have  the person's levels, 0-5
 * @param {Record<string, number>} req   the role's required levels, 1-5
 * @returns {{ratio: number, strengths: string[], gaps: {skill: string, need: number, have: number}[]}}
 */
function skillMatch(have, req) {
  const entries = Object.entries(req);
  let got = 0;
  let total = 0;
  const strengths = [];
  const gaps = [];
  for (const [skill, need] of entries) {
    const h = have[skill] ?? 0;
    got += Math.min(h, need);
    total += need;
    if (h >= need) strengths.push(`${skill} (L${Math.floor(h)})`);
    else gaps.push({ skill, need, have: h });
  }
  return { ratio: total ? got / total : 1, strengths, gaps };
}
/**
 * Work-style similarity between a person and a company, 0-1.
 * Compares the four trait sliders (1-5 each); 1 = identical, 0 = opposite on every trait. Missing traits count as 3.
 */
function cultureMatch(a, b) {
  let dist = 0;
  for (const t of TRAITS) dist += Math.abs((a[t] ?? 3) - (b[t] ?? 3));
  return 1 - dist / (TRAITS.length * 4);
}
/**
 * The LockFit score shown everywhere in the app (0-100).
 * - Without a business (e.g. a job from another site): skills only.
 * - With a LockedIn business: 65% skills + 35% work-style (culture) match.
 * Also returns strengths and gaps so the UI can say why.
 */
function matchRole(p, req, biz) {
  const sm = skillMatch(p.skills, req);
  const skillScore = Math.round(sm.ratio * 100);
  if (!biz) {
    return { score: skillScore, skillScore, cultureScore: null, strengths: sm.strengths, gaps: sm.gaps };
  }
  const cultureScore = Math.round(cultureMatch(p.traits, biz.traits) * 100);
  return {
    score: Math.round(sm.ratio * 65 + cultureScore / 100 * 35),
    skillScore,
    cultureScore,
    strengths: sm.strengths,
    gaps: sm.gaps
  };
}
/** Words in a job posting that point to each skill (prefixes like "analy" catch analyst/analysis/analytics). */
const KEYWORDS = {
  Communication: ["communicat", "collaborat", "stakeholder", "present", "liaise"],
  "Problem Solving": ["problem", "troubleshoot", "analy", "diagnos", "solution"],
  "Customer Service": ["customer", "client", "service", "support", "guest"],
  Sales: ["sales", "revenue", "quota", "prospect", "account manager", "business development"],
  "Patient Care": ["patient", "nursing", "clinical", "care", "medical"],
  "Project Management": ["project", "schedule", "coordinat", "deadline", "deliverable"],
  "Data Analysis": ["data", "sql", "report", "metrics", "analytics", "excel"],
  Coding: ["software", "developer", "code", "javascript", "python", "react", "engineer", "api"],
  Design: ["design", "figma", "adobe", "brand", "creative", "ui", "ux"],
  Writing: ["writ", "copy", "content", "editor", "document"],
  Leadership: ["lead", "manage", "mentor", "supervis", "team"],
  "Safety & Trades": ["safety", "electric", "install", "repair", "maintenance", "wiring", "code compliance"]
};
/**
 * Guess a posting's required skills from its text, for jobs that come from other sites with no skill data.
 * Picks up to 3 skills with the most keyword hits and asks for level 2 in each (a reasonable entry bar).
 */
function inferReq(text) {
  const t = text.toLowerCase();
  const scored = SKILLS.map((s) => ({ s, n: KEYWORDS[s].filter((k) => t.includes(k)).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 3);
  const req = {};
  for (const { s } of scored) req[s] = 2;
  return req;
}
export {
  cultureMatch,
  inferReq,
  matchRole,
  skillMatch
};
