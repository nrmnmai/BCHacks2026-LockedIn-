// Today: the daily to-do list ("the grind") + a side column with your top match and focus skills.
import { fieldOf } from '../data.js';
import { currentStage, PATHS } from '../career.js';
import { matchRole } from '../match.js';
import { TIER_NAMES } from '../tasks.js';
import { state, solve, unsolve, roles, getBiz, streak } from '../store.js';
import { esc, bar, scoreBadge, tag, burst, floatUp, avatar, timeLeft } from '../ui.js';
import { lockieSays, tipOfDay } from '../mascot.js';
import { myApps, now, slotLabel } from '../store.js';
import { todayNum } from '../streak.js';

function taskRow(t, done) {
  return `
  <button class="card task fx soft ${done ? 'done' : ''}" data-action="solveTask" data-id="${esc(t.id)}" data-sound="none">
    <span class="check ${done ? 'on' : ''}">${done ? '✓' : ''}</span>
    <span class="grow">
      <div class="text">${esc(t.text)}</div>
      <div class="tags">${tag(t.skill)}${tag(TIER_NAMES[t.tier])}${tag(`⏱ ${t.minutes} min`)}${tag(`+${t.xp} XP`, true)}</div>
    </span>
  </button>`;
}

/** Offers waiting on you, shown at the top of Today. */
function nudges() {
  const todo = myApps().filter((a) => ['offered', 'matched', 'tested'].includes(a.stage) || (a.stage === 'final' && !a.final));
  return todo
    .map((a) => {
      const biz = getBiz(a.bizId);
      const what = { offered: `accept within ${timeLeft(a.acceptBy - now())}`, matched: 'step 1: written test', tested: 'step 2: AI interview', final: a.finalInvite?.booked ? `final call ${slotLabel(a.finalInvite.booked)}` : 'step 3: book your final call' }[a.stage];
      return `<button class="card nudge fx" data-action="tab" data-tab="matches">
        <span class="logo-tile sm">${esc(biz.logo)}</span>
        <span class="grow"><b>${esc(a.roleTitle)} · ${esc(biz.name)}</b><div class="dim">🧩 Your LockedIn offer: ${what}</div></span>
        <span class="glow-lime">Go →</span></button>`;
    })
    .join('');
}

export function render() {
  const p = state.seeker;
  const f = fieldOf(p.field);
  const st = streak();
  const tasks = p.plan?.tasks ?? [];
  const done = tasks.filter((t) => p.doneToday.includes(t.id));
  const minutesLeft = tasks.filter((t) => !p.doneToday.includes(t.id)).reduce((n, t) => n + t.minutes, 0);
  const allDone = tasks.length > 0 && done.length === tasks.length;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const best = roles()
    .map((r) => ({ r, b: getBiz(r.businessId), m: matchRole(p, r.skills, getBiz(r.businessId)) }))
    .sort((a, b) => b.m.score - a.m.score)[0];
  const path = PATHS[p.field];
  const at = currentStage(path, p.skills);
  const focus = [...new Set(tasks.map((t) => t.skill))].slice(0, 3);

  const status = allDone
    ? ['Day complete 🎉', 'Everything ticked. New tasks tomorrow.']
    : st.atRisk
    ? [`🔥 ${st.current}-day streak at risk`, 'Tick one task to keep it alive.']
    : [`🔥 ${st.current}-day streak · secured`, `About ${minutesLeft} min left today.`];

  return `
  <div class="split">
    <div>
      <div class="row gap16 today-head">
        ${avatar(p.photo, p.name, 56, 'ring')}
        <div class="grow"><h1 class="h1">${greet}, ${esc(p.name)} 👋</h1>
        <p class="dim">${f.emoji} ${f.name} · today's list targets your weakest skills so your matches improve fastest</p></div>
      </div>
      ${lockieSays(allDone ? 'You crushed today! Go check your matches. They just got better. 🎉' : tipOfDay(todayNum()), allDone ? 'cheer' : 'happy')}
      ${nudges()}

      <div class="card row gap16 ${allDone ? 'lit' : st.atRisk ? 'risk' : ''}">
        <div class="ring ${done.length ? 'on' : ''}">${done.length}/${tasks.length}</div>
        <div class="grow">
          <div class="h2">${status[0]}</div>
          <div class="dim">${status[1]}</div>
          ${bar(tasks.length ? (done.length / tasks.length) * 100 : 0)}
        </div>
      </div>

      <div class="section">Today's grind</div>
      ${tasks.map((t) => taskRow(t, p.doneToday.includes(t.id))).join('')}
      <p class="dim mt12">Tick a task once you've actually done it (tap again to untick). Tasks get harder as your skill level rises.</p>
    </div>

    <div style="padding-top:42px">
      ${
        best
          ? `<button class="card fx ${best.m.score >= 75 ? 'lit' : ''}" data-action="tab" data-tab="matches">
        <div class="label">Your top match right now</div>
        <div class="row gap10 mt8"><span style="font-size:32px">${best.b.logo}</span>
          <span class="grow"><div class="h2">${esc(best.r.title)}</div><div class="dim">${esc(best.b.name)}</div></span>${scoreBadge(best.m.score)}</div>
        <div class="dim mt8 glow-lime">View perfect matches →</div>
      </button>`
          : ''
      }
      <div class="card">
        <div class="label">Skill focus today</div>
        ${focus
          .map((k) => `<div class="mt12"><div class="row between"><span>${esc(k)}</span><span class="dim">L${p.skills[k].toFixed(1)}</span></div>${bar((p.skills[k] / 5) * 100, 'var(--lime)', 6)}</div>`)
          .join('')}
      </div>
      <button class="card ice fx ice" data-action="tab" data-tab="career">
        <div class="label" style="color:var(--ice)">🎯 Long-term goal</div>
        <div class="h2 mt4">${esc(path[Math.max(p.target, at)].title)}</div>
        <div class="dim">Now: ${esc(path[at].title)} · see your path →</div>
      </button>
      <button class="card promo fx" data-action="tab" data-tab="scroll">
        <div style="font-size:26px">📱</div>
        <div class="h2 mt4">Doomscroll jobs</div>
        <div class="dim">Reels, but every post is a real job with a fit score. Do your grind first 😉</div>
      </button>
    </div>
  </div>`;
}

export const actions = {
  solveTask: (el) => {
    const id = el.dataset.id;
    if (state.seeker.doneToday.includes(id)) return unsolve(id);
    const task = state.seeker.plan.tasks.find((t) => t.id === id);
    burst(el.querySelector('.check'));
    floatUp(el, `+${task.xp} XP`);
    solve(id);
  },
};
