// Career planning: your long-term goal, the AI dream job, the stage ladder for your field, milestones, and month / year / 5-year goals.
import { currentStage, HORIZONS, PATHS, stageProgress } from '../career.js';
import { fieldOf } from '../data.js';
import { ai, aiBadge } from '../ai.js';
import { mascot } from '../mascot.js';
import { openDreamQuiz } from './dream-quiz.js';
import { state, setTarget, toggleCheck, addGoal, toggleGoal, removeGoal, updateSeeker } from '../store.js';
import { esc, bar, burst } from '../ui.js';

let dreaming = false;

function stageHTML(st, si, at, target, path) {
  const p = state.seeker;
  const done = si < at;
  const here = si === at;
  const isGoal = si === target;
  const pct = Math.round(stageProgress(st, p.skills) * 100);
  const cls = done ? 'done' : here ? 'here' : isGoal ? 'goal' : '';
  return `
  <div class="stage ${cls}">
    <div class="rail">
      <div class="line top ${si === 0 ? 'none' : done || here ? 'on' : ''}"></div>
      <div class="node ${done || here ? 'on' : isGoal ? 'goal' : ''} ${here ? 'here' : ''}"></div>
      <div class="line bottom ${si === path.length - 1 ? 'none' : done ? 'on' : ''}"></div>
    </div>
    <div class="card">
      <div class="row gap8 wrapx">
        <div class="h2">${esc(st.title)}</div>
        ${done ? '<span class="spill lime">✓ Done</span>' : ''}
        ${here ? '<span class="spill lime">● You are here</span>' : ''}
        ${isGoal ? '<span class="spill ice">🎯 Long-term goal</span>' : ''}
      </div>
      <div class="dim">${esc(st.years)} · ${esc(st.pay)}</div>
      <div class="tags mt12">
        ${Object.entries(st.skills)
          .map(([k, need]) => {
            const ok = (p.skills[k] ?? 0) >= need;
            return `<span class="tag ${ok ? 'lime' : ''}">${ok ? '✓' : '○'} ${esc(k)} L${need}</span>`;
          })
          .join('')}
      </div>
      ${!done && !here ? bar(pct, isGoal ? 'var(--ice)' : 'var(--dim)', 5) : ''}
      <div class="mt12">
        ${st.milestones
          .map((ms, mi) => {
            const id = `${si}:${mi}`;
            const ticked = p.checks.includes(id);
            return `<button class="milestone fx soft ice ${ticked ? 'done' : ''}" data-action="cCheck" data-id="${id}" data-sound="none">
              <span class="check round ice ${ticked ? 'on' : ''}">${ticked ? '✓' : ''}</span><span>${esc(ms)}</span></button>`;
          })
          .join('')}
      </div>
      ${si > at && !isGoal ? `<button class="mt8 fx ice" style="color:var(--ice);font-weight:800;font-size:13px;border-radius:8px;padding:4px" data-action="cTarget" data-i="${si}" data-sound="none">🎯 Make this my long-term goal</button>` : ''}
    </div>
  </div>`;
}

function goalsHTML() {
  const p = state.seeker;
  return HORIZONS.map((h) => {
    const goals = p.goals.filter((g) => g.horizon === h.id);
    return `
    <div class="card">
      <div class="row between"><div class="h2">${h.emoji} ${h.label}</div><span class="dim">${goals.filter((g) => g.done).length}/${goals.length}</span></div>
      ${goals
        .map(
          (g) => `<div class="goal-row ${g.done ? 'done' : ''}">
            <button class="check round ${g.done ? 'on' : ''} fx" data-action="cGoal" data-id="${esc(g.id)}" data-sound="none">${g.done ? '✓' : ''}</button>
            <span class="grow gtext">${esc(g.text)}</span>
            <button class="x" data-action="cGoalDel" data-id="${esc(g.id)}" title="Remove">×</button>
          </div>`
        )
        .join('')}
      <div class="add-row">
        <input class="input" id="goal-${h.id}" placeholder="Add a goal…" data-enter="cGoalAdd" data-h="${h.id}">
        <button class="plus fx" data-action="cGoalAdd" data-h="${h.id}" data-sound="none">+</button>
      </div>
    </div>`;
  }).join('');
}

function dreamCard() {
  const d = state.seeker.dreamJob;
  if (dreaming)
    return `<div class="card dream"><div class="row gap16">${mascot('think', 70, 'bob')}<div><div class="h2">Designing your dream job…</div><div class="dim">Reading your skills, work style, location and goals.</div></div></div></div>`;
  if (!d)
    return `<div class="card dream"><div class="row gap16 wrapx">${mascot('wink', 70)}<div class="grow"><div class="h2">What's your dream job, really?</div>
      <div class="dim">Take a 2-minute quiz. AI mixes your answers with your verified skills and location to design the role that fits you. Then make it your long-term goal and we map the path.</div></div>
      <button class="btn fx" style="width:auto" data-action="mQuiz">✨ Find my dream job</button></div></div>`;
  return `<div class="card dream lit">
    <div class="row between wrapx gap8"><span class="label glow-lime">✨ Your dream job ${aiBadge(d)}</span><span class="row gap8"><button class="chip fx" data-action="mDream" title="New idea from the same answers">↻ Regenerate</button><button class="chip fx" data-action="mQuiz">📝 Retake quiz</button></span></div>
    <div class="dream-title">${esc(d.title)}</div>
    <div class="dim">${esc(d.companyType)} · ${esc(d.where)} · ${esc(d.pay)}</div>
    <p class="mt12">${esc(d.pitch)}</p>
    ${(d.fromSurvey || []).length ? `<div class="improve ice mt12"><div class="label" style="color:var(--ice)">🧩 Why it fits your answers</div><ul class="ticks mt4">${d.fromSurvey.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    <div class="grid2 mt8">
      <div><div class="label mt8">A day in the life</div><ul class="ticks">${(d.dayInLife || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div><div class="label mt8">Why you</div><ul class="ticks">${(d.whyYou || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    </div>
    ${(d.skillsToBuild || []).length ? `<div class="label mt12">Skills to build</div><div class="tags">${d.skillsToBuild.map((s) => `<span class="tag warn">${esc(s.skill)} → L${s.level}</span>`).join('')}</div>` : ''}
    <div class="btns mt8"><button class="btn ghost fx" data-action="tab" data-tab="matches">Find roles like this</button>
    ${dreamIndex() === Math.max(state.seeker.target, currentStage(PATHS[state.seeker.field], state.seeker.skills)) ? '<button class="btn ghost" disabled>✓ This is your long-term goal</button>' : '<button class="btn fx" data-action="mDreamStar">🎯 Make it my long-term goal</button>'}</div>
  </div>`;
}

/** Which stage on your path the dream job lines up with. */
function dreamIndex() {
  const p = state.seeker;
  const path = PATHS[p.field];
  const title = (p.dreamJob?.title || '').toLowerCase();
  const i = path.findIndex((s) => s.title.toLowerCase() === title || title.includes(s.title.toLowerCase().split(' ')[0]));
  return i < 0 ? path.length - 1 : i;
}

export function render() {
  const p = state.seeker;
  const f = fieldOf(p.field);
  const path = PATHS[p.field];
  const at = currentStage(path, p.skills);
  const target = Math.max(p.target, at);
  const goal = path[target];
  const goalPct = Math.round(stageProgress(goal, p.skills) * 100);
  const msDone = path.reduce((n, st, si) => n + st.milestones.filter((_, mi) => p.checks.includes(`${si}:${mi}`)).length, 0);
  const msTotal = path.reduce((n, st) => n + st.milestones.length, 0);
  const gaps = Object.entries(goal.skills)
    .map(([k, need]) => ({ k, need, have: p.skills[k] ?? 0 }))
    .filter((g) => g.have < g.need)
    .sort((a, b) => b.need - b.have - (a.need - a.have));

  return `
    <h1 class="h1">Career</h1>
    <p class="dim" style="margin-bottom:16px">The big picture. Daily tasks build skills, skills unlock stages, stages get you to your long-term goal.</p>

    <div class="card career-hero">
      <div class="label glow-lime">🎯 Long-term goal</div>
      <div class="career-title">${esc(goal.title)}</div>
      <div class="dim">${f.emoji} ${f.name} · ${esc(goal.years)} · ${esc(goal.pay)}</div>
      <div class="grid2 mt16" style="gap:14px 28px">
        <div><div class="row between"><span>Skills ready</span><b class="glow-lime">${goalPct}%</b></div>${bar(goalPct, 'var(--lime)', 10)}</div>
        <div><div class="row between"><span>Milestones</span><b style="color:var(--ice)">${msDone}/${msTotal}</b></div>${bar((msDone / msTotal) * 100, 'var(--ice)', 10)}</div>
      </div>
      ${
        gaps.length
          ? `<button class="dim mt16" data-action="tab" data-tab="today" style="display:block">Your daily grind is closing these gaps:
              <b style="color:var(--warn)">${esc(gaps.map((g) => `${g.k} L${Math.floor(g.have)}→L${g.need}`).join(' · '))}</b>
              <span class="glow-lime">  Go to Today →</span></button>`
          : '<p class="dim mt16 glow-lime">Skill requirements met. Finish the milestones and go get it.</p>'
      }
    </div>

    <div class="section">Your dream job</div>
    ${dreamCard()}

    <div class="split wide">
      <div><div class="section">Your path</div>${path.map((st, si) => stageHTML(st, si, at, target, path)).join('')}</div>
      <div><div class="section">Goals by timeframe</div>${goalsHTML()}</div>
    </div>`;
}

export const actions = {
  mQuiz: () => openDreamQuiz(() => document.querySelector('.card.dream')?.scrollIntoView({ behavior: 'smooth', block: 'center' })),
  mDream: async () => {
    if (!state.seeker.dreamSurvey) return openDreamQuiz();
    const p = state.seeker;
    dreaming = true;
    updateSeeker({});
    const res = await ai('dreamJob', { field: p.field, skills: p.skills, traits: p.traits, city: p.city, km: p.km, remote: p.remote, headline: p.resume.headline, summary: p.resume.summary, target: p.target, survey: p.dreamSurvey || [] });
    dreaming = false;
    updateSeeker({ dreamJob: res });
  },
  mDreamStar: () => setTarget(dreamIndex()),
  cCheck: (el) => {
    const id = el.dataset.id;
    if (!state.seeker.checks.includes(id)) burst(el.querySelector('.check'), 'var(--ice)');
    toggleCheck(id);
  },
  cTarget: (el) => setTarget(Number(el.dataset.i)),
  cGoal: (el) => {
    const g = state.seeker.goals.find((x) => x.id === el.dataset.id);
    if (g && !g.done) burst(el);
    toggleGoal(el.dataset.id);
  },
  cGoalDel: (el) => removeGoal(el.dataset.id),
  cGoalAdd: (el) => {
    const input = document.getElementById(`goal-${el.dataset.h}`);
    const text = input?.value.trim();
    if (!text) return;
    addGoal(el.dataset.h, text);
    document.getElementById(`goal-${el.dataset.h}`)?.focus();
  },
};
