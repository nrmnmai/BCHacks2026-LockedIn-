// Career: north-star goal, the stage ladder for your field, milestones, and month / year / 5-year goals.
import { currentStage, HORIZONS, PATHS, stageProgress } from '../career.js';
import { fieldOf } from '../data.js';
import { state, setTarget, toggleCheck, addGoal, toggleGoal, removeGoal } from '../store.js';
import { esc, bar, burst } from '../ui.js';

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
        ${isGoal ? '<span class="spill ice">🧭 North star</span>' : ''}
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
      ${si > at && !isGoal ? `<button class="mt8 fx ice" style="color:var(--ice);font-weight:800;font-size:13px;border-radius:8px;padding:4px" data-action="cTarget" data-i="${si}" data-sound="none">🧭 Make this my north star</button>` : ''}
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
    <p class="dim" style="margin-bottom:16px">The big picture. Daily tasks build skills, skills unlock stages, stages get you to your north star.</p>

    <div class="card career-hero">
      <div class="label glow-lime">Your north star</div>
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

    <div class="split wide">
      <div><div class="section">Your path</div>${path.map((st, si) => stageHTML(st, si, at, target, path)).join('')}</div>
      <div><div class="section">Long-term goals</div>${goalsHTML()}</div>
    </div>`;
}

export const actions = {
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
