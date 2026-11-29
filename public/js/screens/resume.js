// Resume (seeker): a real resume page you edit in place, an import box (drop a PDF/Word file or paste text and AI fills it in),
// and an AI review connected to your career path.
import { ai, aiBadge } from '../ai.js';
import { PATHS, currentStage } from '../career.js';
import { fieldOf } from '../data.js';
import { mascot } from '../mascot.js';
import { cityLabel } from '../places.js';
import { ACCEPT, fileToText } from '../resume-import.js';
import { state, meCandidate, addExperience, removeExperience, addGoal, updateSeeker, saveQuiet, importResume } from '../store.js';
import { esc, toast } from '../ui.js';
import { openCandidate } from './shared.js';

let reviewing = false;
const imp = { text: '', busy: false, status: '', file: '', result: null };

// ---------------------------------------------------------------- typing goes straight into the resume (no re-render)

export function bind(key, value) {
  const p = state.seeker;
  const r = p.resume;
  if (key === 'import') {
    imp.text = value;
    return;
  }
  if (key === 'name') p.name = value;
  else if (['headline', 'summary', 'education'].includes(key)) r[key] = value;
  else {
    const [kind, id, field] = key.split('.');
    const e = r.experience.find((x) => x.id === id);
    if (!e) return;
    if (kind === 'x') e[field] = value;
    if (kind === 'b') e.bullets[Number(field)] = value;
  }
  saveQuiet();
}

// ---------------------------------------------------------------- the resume page

const field = (bindKey, value, placeholder, cls = '', tag = 'input') =>
  tag === 'textarea'
    ? `<textarea class="rd-in auto ${cls}" id="rd-${bindKey.replace(/\./g, '-')}" data-bind="${bindKey}" rows="1" placeholder="${esc(placeholder)}">${esc(value || '')}</textarea>`
    : `<input class="rd-in ${cls}" id="rd-${bindKey.replace(/\./g, '-')}" data-bind="${bindKey}" value="${esc(value || '')}" placeholder="${esc(placeholder)}">`;

function expHTML(e) {
  const bullets = e.bullets.length ? e.bullets : [''];
  return `
  <div class="rd-exp">
    <div class="rd-exp-head">
      ${field(`x.${e.id}.title`, e.title, 'Job title', 'rd-role')}
      ${field(`x.${e.id}.years`, e.years, '2023–now', 'rd-years')}
      <button class="rd-x" data-action="rDelExp" data-id="${e.id}" title="Remove this role">×</button>
    </div>
    ${field(`x.${e.id}.company`, e.company, 'Company · City', 'rd-company')}
    <ul class="rd-bullets">
      ${bullets
        .map(
          (b, i) => `<li>${field(`b.${e.id}.${i}`, b, i === 0 ? 'What you achieved. Numbers help, e.g. "Served 200+ customers a day"' : 'Another result… (Enter adds a line)', 'rd-bullet', 'textarea').replace(
            '<textarea ',
            `<textarea data-enter="rBullet" data-id="${e.id}" data-i="${i}" `
          )}</li>`
        )
        .join('')}
    </ul>
  </div>`;
}

function skillsHTML(p) {
  const top = Object.entries(p.skills)
    .filter(([, v]) => v >= 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  if (!top.length) return '<p class="rd-muted">Do your daily tasks to earn verified skills. They show up here automatically.</p>';
  return `<div class="rd-skills">${top
    .map(([k, v]) => `<span class="rd-skill">${esc(k)} <span class="rd-dots">${'●'.repeat(Math.round(v))}${'○'.repeat(5 - Math.round(v))}</span></span>`)
    .join('')}</div>`;
}

function docHTML() {
  const p = state.seeker;
  const r = p.resume;
  const f = fieldOf(p.field);
  return `
  <div class="resume-doc">
    <div class="rd-top">
      ${field('name', p.name, 'Your name', 'rd-name')}
      ${field('headline', r.headline, 'Headline, e.g. Junior developer who ships · React · SQL', 'rd-headline')}
      <div class="rd-contact">📍 ${esc(cityLabel(p.city || 'Vancouver'))}${p.remote ? ' · open to remote' : ''} · ${f.emoji} ${esc(f.name)} · ✅ Open to work</div>
    </div>

    <div class="rd-h">Summary</div>
    ${field('summary', r.summary, '2–3 sentences: who you are, your proudest result, and what you want next.', 'rd-summary', 'textarea')}

    <div class="rd-h">Experience</div>
    ${r.experience.length ? r.experience.map(expHTML).join('') : '<p class="rd-muted">No roles yet. Jobs, internships, volunteering and school projects all count.</p>'}
    <button class="rd-add" data-action="rAddExp">+ Add experience</button>

    <div class="rd-h">Education</div>
    ${field('education', r.education, 'e.g. BSc Computer Science, UBC (2024)', 'rd-edu')}

    <div class="rd-h">Skills <span class="rd-verified">✔ LockedIn verified</span></div>
    ${skillsHTML(p)}
  </div>`;
}

// ---------------------------------------------------------------- import + review cards

function importCard() {
  return `
  <div class="card import-card">
    <div class="row gap10">${mascot('wink', 44)}<div class="grow"><div class="h2">Already have a resume?</div><div class="dim small">Drop it in and AI fills in the page for you.</div></div></div>
    <label class="dropzone mt12 ${imp.busy ? 'busy' : ''}" id="r-drop">
      <input type="file" id="r-file" accept="${ACCEPT}" hidden>
      <div class="dz-icon">${imp.busy ? '⏳' : '📄'}</div>
      <div><b>${imp.busy ? esc(imp.status || 'Reading…') : 'Drop your resume here'}</b></div>
      <div class="dim small">${imp.file ? esc(imp.file) : 'PDF, Word (.docx) or .txt · or click to choose'}</div>
    </label>
    <div class="dim small mt12">…or paste the text:</div>
    <textarea class="input mt4" id="r-import" data-bind="import" rows="4" placeholder="Paste your whole resume here">${esc(imp.text)}</textarea>
    <button class="btn fx" data-action="rImport" ${imp.busy ? 'disabled' : ''}>✨ Fill my resume</button>
    ${imp.result ? `<div class="dim small mt8">Last import: ${aiBadge(imp.result)}</div>` : ''}
  </div>`;
}

function reviewCard() {
  const r = state.seeker.review;
  if (reviewing)
    return `<div class="card"><div class="row gap16">${mascot('think', 64, 'bob')}<div><div class="h2">Reviewing your resume…</div><div class="dim">Checking impact, clarity, and how it lines up with your long-term goal.</div></div></div></div>`;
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
    <div class="label mt16">🎯 Connects to your career path</div>
    ${(r.careerLinks || [])
      .map(
        (c) => `<div class="improve ice"><div>${esc(c.text)}</div>
        <button class="chip fx mt8" data-action="rGoal" data-goal="${esc(c.goal)}">+ Add goal: ${esc(c.goal)}</button></div>`
      )
      .join('')}
  </div>`;
}

export function render() {
  return `
    <div class="page-head"><div><h1 class="h1">Resume</h1>
      <p class="dim">Click any line to edit. Changes save automatically. Skills are verified by your daily grind.</p></div>
      <button class="chip fx" data-action="rPreview">👁 See what employers see</button></div>
    <div class="split resume-split">
      <div>${docHTML()}</div>
      <div>${importCard()}${reviewCard()}</div>
    </div>`;
}

// ---------------------------------------------------------------- wiring that data-action can't do (auto-grow, drag & drop)

const grow = (ta) => {
  ta.style.height = 'auto';
  ta.style.height = `${ta.scrollHeight + 2}px`;
};

const growAll = (root = document) => root.querySelectorAll('textarea.auto').forEach(grow);
window.addEventListener('resize', () => growAll());

export function afterRender(root) {
  root.querySelectorAll('textarea.auto').forEach((ta) => {
    grow(ta);
    ta.oninput = () => grow(ta);
  });
  // Re-measure once the web font has loaded (it's wider than the fallback font, so lines wrap differently).
  document.fonts?.ready.then(() => growAll(root));
  requestAnimationFrame(() => growAll(root));
  const zone = root.querySelector('#r-drop');
  const input = root.querySelector('#r-file');
  if (!zone || !input) return;
  input.onchange = () => input.files[0] && readFile(input.files[0]);
  zone.ondragover = (e) => {
    e.preventDefault();
    zone.classList.add('over');
  };
  zone.ondragleave = () => zone.classList.remove('over');
  zone.ondrop = (e) => {
    e.preventDefault();
    zone.classList.remove('over');
    const f = e.dataTransfer.files[0];
    if (f) readFile(f);
  };
}

const rerender = () => updateSeeker({});

async function readFile(file) {
  if (file.size > 8 * 1024 * 1024) return toast('That file is over 8 MB. Try a PDF export or paste the text.');
  Object.assign(imp, { busy: true, status: 'Reading your file…', file: file.name });
  rerender();
  try {
    imp.text = (await fileToText(file)).trim();
    if (imp.text.length < 40) throw new Error('Couldn’t find much text in that file (is it a scanned image?). Try pasting the text instead.');
  } catch (err) {
    Object.assign(imp, { busy: false, status: '' });
    toast(err.message || 'Couldn’t read that file');
    return rerender();
  }
  await fill();
}

async function fill() {
  const r = state.seeker.resume;
  const hasContent = r.summary || r.experience.length || r.education;
  if (hasContent && !confirm('Replace what’s on your resume now with the imported one?')) {
    imp.busy = false;
    return rerender();
  }
  Object.assign(imp, { busy: true, status: 'AI is filling in your resume…' });
  rerender();
  const res = await ai('resumeParse', { text: imp.text.slice(0, 12000), field: state.seeker.field });
  Object.assign(imp, { busy: false, status: '', result: res });
  importResume(res);
}

// ---------------------------------------------------------------- actions

export const actions = {
  rImport: () => {
    if (imp.text.trim().length < 40) {
      toast('Paste your resume text (or drop a file) first');
      return document.getElementById('r-import')?.focus();
    }
    fill();
  },
  rPreview: () => openCandidate(meCandidate(), { biz: null }),
  rAddExp: () => {
    addExperience({ title: '', company: '', years: '', bullets: [''] });
    const last = state.seeker.resume.experience.at(-1);
    document.getElementById(`rd-x-${last.id}-title`)?.focus();
  },
  rDelExp: (el) => {
    const e = state.seeker.resume.experience.find((x) => x.id === el.dataset.id);
    if (e && (e.title || e.bullets.some(Boolean)) && !confirm(`Remove "${e.title || 'this role'}" from your resume?`)) return;
    removeExperience(el.dataset.id);
  },
  // Enter in a bullet adds a new bullet below it; Enter on an empty last bullet just leaves it.
  rBullet: (el) => {
    const e = state.seeker.resume.experience.find((x) => x.id === el.dataset.id);
    if (!e) return;
    const i = Number(el.dataset.i);
    if (!el.value.trim()) return;
    e.bullets = e.bullets.filter((b, j) => b.trim() || j <= i);
    e.bullets.splice(i + 1, 0, '');
    updateSeeker({});
    document.getElementById(`rd-b-${e.id}-${i + 1}`)?.focus();
  },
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
    const res = await ai('resumeReview', { resume: meCandidate() && { ...p.resume, experience: meCandidate().experience }, field: p.field, skills: p.skills, stage: path[at].title, target: goal.title, gaps });
    reviewing = false;
    updateSeeker({ review: res });
  },
  rGoal: (el) => addGoal('year', el.dataset.goal),
};
