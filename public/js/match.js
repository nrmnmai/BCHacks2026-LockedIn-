import { SKILLS, TRAITS } from './data.js';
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
function cultureMatch(a, b) {
  let dist = 0;
  for (const t of TRAITS) dist += Math.abs((a[t] ?? 3) - (b[t] ?? 3));
  return 1 - dist / (TRAITS.length * 4);
}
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
