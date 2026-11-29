// Resume (seeker): exactly what employers see, an editor, and an AI review connected to your career path.
import { ai, aiBadge } from '../ai.js';
import { PATHS, currentStage } from '../career.js';
import { mascot } from '../mascot.js';
import { mountMaps } from '../map.js';
import { state, meCandidate, setResume, addExperience, removeExperience, addGoal, updateSeeker } from '../store.js';
import { esc, burst } from '../ui.js';
import { resumeHTML } from './shared.js';

let reviewing = false;
const draft = { headline: null, summary: null, education: null };
const exp = { title: '', company: '', years: '', bullets: '' };

export function bind(key, value) {
  if (key.startsWith('x.')) exp[key.slice(2)] = value;
  else draft[key] = value;
}

function reviewCard() {
  const r = state.seeker.review;
  if (reviewing)
    return `<div class="card"><div class="row gap16">${mascot('think', 64, 'bob')}<div><div class="h2">Reviewing your resume…</div><div class="dim">Checking impact, clarity, and how it lines up with your north star.</div></div></div></div>`;
  if (!r)
    return `<div class="card dream"><div class="row gap16">${mascot('wink', 64)}<div class="grow"><div class="h2">AI resume review</div><div class="dim">Get a score, concrete rewrites, and how your resume connects to your career path.</div></div></div>
      <button class="btn fx" data-action="rReview">✨ Review my resume</button></div>`;
  return `<div class="card lit">
    <div class="row between"><span class="label glow-lime">AI resume review ${aiBadge(r)}</span><button class="chip fx" data-action="rReview">↻ Re-run</button></div>
    <div class="row gap16 mt12"><div class="score-ring" style="--p:${r.score};--c:${r.score >= 75 ? 'var(--lime)' : r.score >= 55 ? 'var(--warn)' : 'var(--bad)'}"><span>${r.score}</span></div>
      <div class="grow"><b>${esc(r.summary)}</b></div></div>
    <div class="label mt16">What's working</div>
    <ul class="ticks">${(r.strengths || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    <div class="label mt16">Make it stronger</div>
    ${(r.improvements || []).map((i) => `<div class="improve"><b>${esc(i.issue)}</b><div class="dim mt4">${esc(i.fix)}</div></div>`).join('')}
    <div class="label mt16">🧭 Connects to your career path</div>
    ${(r.careerLinks || [])
      .map(
        (c) => `<div class="improve ice"><div>${esc(c.text)}</div>
        <button class="chip fx mt8" data-action="rGoal" data-goal="${esc(c.goal)}">+ Add goal: ${esc(c.goal)}</button></div>`
      )
      .join('')}
  </div>`;
}

export function render() {
  const p = state.seeker;
  const r = p.resume;
  const me = { ...meCandidate(), summary: r.summary };
  return `
    <div class="page-head"><div><h1 class="h1">Resume</h1>
      <p class="dim">Exactly what employers see. Skills are verified by your daily grind and update automatically.</p></div></div>
    <div class="split even">
      <div>
        <div class="section">Preview · employer view</div>
        <div class="card paper">${resumeHTML(me)}</div>
      </div>
      <div>
        <div class="section">Edit</div>
        <div class="card">
          <label class="label">Headline</label>
          <input class="input" id="r-headline" data-bind="headline" value="${esc(draft.headline ?? r.headline)}" placeholder="e.g. Junior developer who ships · React · SQL">
          <label class="label mt12" style="display:block">Summary</label>
          <textarea class="input" id="r-summary" data-bind="summary" placeholder="2-3 sentences: who you are, your proudest result, what you want next.">${esc(draft.summary ?? r.summary)}</textarea>
          <label class="label mt12" style="display:block">Education</label>
          <input class="input" id="r-education" data-bind="education" value="${esc(draft.education ?? r.education)}" placeholder="e.g. BSc Computer Science, UBC">
          <button class="btn fx" data-action="rSave">Save</button>
        </div>
        <div class="card">
          <div class="label">Add experience</div>
          <input class="input" id="x-title" data-bind="x.title" placeholder="Role (e.g. Barista, Intern, Volunteer)" value="${esc(exp.title)}">
          <div class="row gap8"><input class="input" id="x-company" data-bind="x.company" placeholder="Company / project" value="${esc(exp.company)}">
          <input class="input" id="x-years" data-bind="x.years" placeholder="2024–now" value="${esc(exp.years)}" style="max-width:130px"></div>
          <textarea class="input" id="x-bullets" data-bind="x.bullets" placeholder="One result per line. Numbers help! e.g. Served 200+ customers a day">${esc(exp.bullets)}</textarea>
          <button class="btn ghost fx" data-action="rAddExp">+ Add to resume</button>
          ${r.experience
            .map((e) => `<div class="row between exp-mini"><span><b>${esc(e.title)}</b> <span class="dim">· ${esc(e.company)}</span></span><button class="x" data-action="rDelExp" data-id="${e.id}">×</button></div>`)
            .join('')}
        </div>
        ${reviewCard()}
      </div>
    </div>`;
}

export function mount(root) {
  mountMaps(root);
}

export const actions = {
  rSave: (el) => {
    const r = state.seeker.resume;
    setResume({ headline: draft.headline ?? r.headline, summary: draft.summary ?? r.summary, education: draft.education ?? r.education });
    burst(el);
  },
  rAddExp: () => {
    if (!exp.title.trim()) return document.getElementById('x-title')?.focus();
    addExperience({ title: exp.title.trim(), company: exp.company.trim(), years: exp.years.trim(), bullets: exp.bullets.split('\n').map((b) => b.trim()).filter(Boolean) });
    Object.assign(exp, { title: '', company: '', years: '', bullets: '' });
    document.querySelectorAll('[data-bind^="x."]').forEach((i) => (i.value = ''));
  },
  rDelExp: (el) => removeExperience(el.dataset.id),
  rReview: async () => {
    const p = state.seeker;
    const path = PATHS[p.field];
    const at = currentStage(path, p.skills);
    const goal = path[Math.max(p.target, at)];
    const gaps = Object.entries(goal.skills)
      .filter(([k, need]) => (p.skills[k] || 0) < need)
      .map(([skill, need]) => ({ skill, need, have: p.skills[skill] || 0 }));
    reviewing = true;
    updateSeeker({});
    const res = await ai('resumeReview', { resume: p.resume, field: p.field, skills: p.skills, stage: path[at].title, target: goal.title, gaps });
    reviewing = false;
    updateSeeker({ review: res });
  },
  rGoal: (el) => addGoal('year', el.dataset.goal),
};
