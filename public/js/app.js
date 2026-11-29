// Entry point: picks the screen to show, renders it, and routes clicks to actions.
//
// How screens work (see js/screens/*.js):
//   render()      -> returns an HTML string
//   mount(root)   -> optional, runs once when the screen first appears
//   afterRender() -> optional, runs after every render of that screen
//   unmount()     -> optional, cleanup when leaving the screen
//   update()      -> optional, if present the screen updates itself instead of being re-rendered
//   actions       -> { name: (el, event) => ... }  wired to <button data-action="name">
//   changes       -> { name: (el) => ... }          wired to <select/input data-change="name">
//   bind(k, v)    -> optional, receives typing from <input data-bind="k">
import { state, subscribe, setTab, leave, ensurePlan, level, streak, tick, clearCelebrate, candById, getBiz } from './store.js';
import { initFx, shell, toggleMute, bar, esc, avatar } from './ui.js';
import { fieldOf, LEVEL_XP } from './data.js';
import { mountMaps } from './map.js';
import { lockfit } from './lockfit.js';
import * as Welcome from './screens/welcome.js';
import * as Today from './screens/today.js';
import * as Matches from './screens/matches.js';
import * as Doomscroll from './screens/doomscroll.js';
import * as Browse from './screens/browse.js';
import * as Agent from './screens/agent.js';
import * as Career from './screens/career.js';
import * as Resume from './screens/resume.js';
import * as Inbox from './screens/inbox.js';
import * as Profile from './screens/profile.js';
import * as Business from './screens/business.js';
import * as Shared from './screens/shared.js';

const SEEKER_TABS = [
  { id: 'today', icon: '✅', label: 'Today' },
  { id: 'jobs', icon: '🔎', label: 'Find a job', short: 'Jobs', group: ['matches', 'scroll', 'browse', 'agent'] },
  { id: 'career', icon: '🧭', label: 'Career' },
  { id: 'resume', icon: '📄', label: 'Resume' },
  { id: 'inbox', icon: '💬', label: 'Inbox' },
  { id: 'profile', icon: '🔥', label: 'Profile & Streak', short: 'Me' },
];
const SEEKER_SCREENS = { today: Today, matches: Matches, scroll: Doomscroll, browse: Browse, agent: Agent, career: Career, resume: Resume, inbox: Inbox, profile: Profile };

// "Find a job" holds three views; the nav button reopens whichever one you used last.
const JOB_VIEWS = [
  { id: 'matches', icon: '💚', label: 'Perfect Matches', short: 'Matches' },
  { id: 'scroll', icon: '📱', label: 'Doomscroll', short: 'Scroll' },
  { id: 'browse', icon: '🗂️', label: 'Browse', short: 'Browse' },
  { id: 'agent', icon: '🤖', label: 'Job Agent', short: 'Agent' },
];
const isJobView = (tab) => JOB_VIEWS.some((v) => v.id === tab);

const ACTIONS = {
  tab: (el) => {
    const t = el.dataset.tab;
    if (t === 'jobs') return setTab(isJobView(state.tab) ? state.tab : state.jobsTab || 'matches');
    if (isJobView(t)) state.jobsTab = t;
    setTab(t);
  },
  logo: () => leave(),
  mute: () => toggleMute(),
  ...Shared.actions,
  ...Welcome.actions,
  ...Today.actions,
  ...Matches.actions,
  ...Doomscroll.actions,
  ...Browse.actions,
  ...Agent.actions,
  ...Career.actions,
  ...Resume.actions,
  ...Inbox.actions,
  ...Profile.actions,
  ...Business.actions,
};
const CHANGES = { ...Shared.changes, ...Welcome.changes, ...Profile.changes, ...Browse.changes, ...Agent.changes };

const root = document.getElementById('app');
let mounted = null; // { key, screen }
let ticking = false; // true while the background clock is updating state
let deferred = false;

function seekerPage(screen) {
  const p = state.seeker;
  const st = streak();
  const lv = level();
  const f = fieldOf(p.field);
  const offers = state.apps.filter((a) => a.candId === 'me' && (['offered', 'matched', 'tested'].includes(a.stage) || (a.stage === 'final' && !a.final))).length;
  const nav = SEEKER_TABS.map((t) =>
    t.id === 'inbox' ? { ...t, badge: state.inbox.length + state.saved.length || 0 } : t.id === 'jobs' ? { ...t, badge: offers } : t
  );
  const headerRight = `
    <button class="pill fx streak-pill ${st.doneToday ? 'lit' : st.atRisk ? 'risk' : ''}" data-action="tab" data-tab="profile">🔥 ${st.current}</button>
    <span class="pill desktop-only">⭐ Lv ${lv}</span>`;
  const sidebarFooter = `
    <button class="card me-card fx" data-action="tab" data-tab="profile">
      <div class="row gap10">
        ${avatar(p.photo, p.name, 40, 'ring')}
        <div class="grow"><b>${esc(p.name)}</b><div class="dim">${f.emoji} Level ${lv}</div></div>
      </div>
      ${bar(((p.xp % LEVEL_XP) / LEVEL_XP) * 100, 'var(--lime)', 6)}
      <div class="dim small">${p.xp % LEVEL_XP}/${LEVEL_XP} XP to level ${lv + 1}</div>
    </button>`;
  let body = screen.render();
  if (isJobView(state.tab)) {
    const seg = `<div class="subnav" role="tablist">${JOB_VIEWS.map(
      (v) => `<button class="seg fx ${v.id === state.tab ? 'on' : ''}" role="tab" data-action="tab" data-tab="${v.id}">
        <span>${v.icon}</span><span class="desktop-only">${v.label}</span><span class="mobile-only">${v.short}</span>${v.id === 'matches' && offers ? `<span class="badge">${offers}</span>` : ''}</button>`
    ).join('')}</div>`;
    body = screen.fullBleed ? `<div class="jobs-full">${seg}${body}</div>` : seg + body;
  }
  return shell({ nav, tab: state.tab, headerRight, sidebarFooter, body, fullBleed: !!screen.fullBleed });
}

function render() {
  let key, screen;
  if (state.mode === 'seeker' && state.seeker) {
    ensurePlan();
    if (!SEEKER_SCREENS[state.tab]) state.tab = 'today';
    screen = SEEKER_SCREENS[state.tab];
    key = `seeker:${state.tab}`;
  } else if (state.mode === 'business' && state.myBiz) {
    screen = Business;
    key = `business:${state.bizTab}`;
  } else {
    screen = Welcome;
    key = 'welcome';
  }

  // Screens like Doomscroll update themselves so their scroll position isn't lost.
  if (mounted?.key === key && screen.update) {
    screen.update();
    refreshBadges();
    return;
  }

  const sameScreen = mounted?.key === key;
  const active = document.activeElement;
  const typing = active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) && active.type !== 'range';

  // Don't yank the page out from under someone typing just because the background clock ticked.
  if (ticking && sameScreen && typing) {
    if (!deferred) {
      deferred = true;
      active.addEventListener('blur', () => ((deferred = false), render()), { once: true });
    }
    return;
  }

  const scrollTop = sameScreen ? document.getElementById('content')?.scrollTop : 0;
  const focus = typing ? { id: active.id, start: active.selectionStart, end: active.selectionEnd } : null;
  if (!sameScreen) mounted?.screen.unmount?.();

  root.innerHTML = screen === Welcome || screen === Business ? screen.render() : seekerPage(screen);

  const content = document.getElementById('content');
  if (content && scrollTop) content.scrollTop = scrollTop;
  if (focus?.id) {
    const el = document.getElementById(focus.id);
    if (el) {
      el.focus({ preventScroll: true });
      try {
        el.setSelectionRange(focus.start, focus.end);
      } catch {}
    }
  }
  mountMaps(root);
  if (!sameScreen) screen.mount?.(root);
  screen.afterRender?.(root);
  mounted = { key, screen };
  celebrate();
}

function refreshBadges() {
  const n = state.inbox.length + state.saved.length;
  document.querySelectorAll('[data-badge="inbox"]').forEach((b) => {
    b.textContent = n;
    b.classList.toggle('hidden', !n);
  });
}

/** Show the LockFit puzzle animation for a new match or a hire, once. */
let celebrating = false;
async function celebrate() {
  const c = state.celebrate;
  if (!c || celebrating) return;
  const a = state.apps.find((x) => x.id === c.appId);
  clearCelebrate();
  if (!a) return;
  celebrating = true;
  const cand = candById(a.candId);
  const biz = getBiz(a.bizId);
  if (c.kind === 'match')
    await lockfit({
      title: 'It’s a LockFit! 🧩',
      sub: `You and ${biz.name} are locked in for ${a.roleTitle}. Next: a 10-minute written test, built for this exact role.`,
      leftImg: cand.photo,
      rightEmoji: biz.logo,
      cta: 'Let’s go',
    });
  else
    await lockfit({
      title: cand.isMe && state.mode === 'seeker' ? 'You’re hired! 🎉' : `${cand.name} is on the team! 🎉`,
      sub: `${a.roleTitle} at ${biz.name} · ${Math.max(1, Math.round((a.hiredAt - a.offeredAt) / 86400000))} day(s) from offer to hire, with 1 human interview.`,
      leftImg: cand.photo,
      rightEmoji: biz.logo,
      cta: state.mode === 'business' ? 'See the team' : 'Amazing',
    });
  celebrating = false;
  if (c.kind === 'hired' && state.mode === 'business') setTab('team');
}

// ---------------------------------------------------------------- event routing

document.addEventListener('click', (e) => {
  if (e.target.closest('#overlay')) return; // overlays handle their own clicks
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) fn(el, e);
});

document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-bind]');
  if (el) mounted?.screen.bind?.(el.dataset.bind, el.value);
  if (e.target.type === 'range') Shared.onSlide(e.target);
});

document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el && CHANGES[el.dataset.change]) CHANGES[el.dataset.change](el);
});

document.addEventListener('keydown', (e) => {
  const action = e.target.dataset?.enter;
  if (e.key === 'Enter' && action && ACTIONS[action]) {
    e.preventDefault();
    ACTIONS[action](e.target, e);
  }
});

subscribe(render);
initFx();
render();

// The hiring clock: demo candidates accept, test and interview on their own; offers expire after 3 days.
setInterval(() => {
  if (state.mode === 'welcome') return;
  ticking = true;
  try {
    tick();
  } finally {
    ticking = false;
  }
}, 2500);
