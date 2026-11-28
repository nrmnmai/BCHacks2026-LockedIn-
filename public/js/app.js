// Entry point: picks the screen to show, renders it, and routes clicks to actions.
//
// How screens work (see js/screens/*.js):
//   render()      -> returns an HTML string
//   mount(root)   -> optional, runs after the HTML is on the page (attach extra listeners)
//   unmount()     -> optional, cleanup when leaving the screen
//   update()      -> optional, if present the screen updates itself instead of being re-rendered
//   actions       -> { name: (el, event) => ... }  wired to <button data-action="name">
//   bind(k, v)    -> optional, receives typing from <input data-bind="k">
import { state, subscribe, setTab, leave, ensurePlan, level, streak } from './store.js';
import { initFx, shell, toggleMute, bar, esc } from './ui.js';
import { fieldOf, LEVEL_XP } from './data.js';
import * as Welcome from './screens/welcome.js';
import * as Today from './screens/today.js';
import * as Perfect from './screens/perfect.js';
import * as Doomscroll from './screens/doomscroll.js';
import * as Career from './screens/career.js';
import * as Inbox from './screens/inbox.js';
import * as Profile from './screens/profile.js';
import * as Business from './screens/business.js';

const SEEKER_TABS = [
  { id: 'today', icon: '✅', label: 'Today' },
  { id: 'perfect', icon: '💚', label: 'Perfect Matches', short: 'Perfect' },
  { id: 'scroll', icon: '📱', label: 'Doomscroll', short: 'Scroll' },
  { id: 'career', icon: '🧭', label: 'Career' },
  { id: 'inbox', icon: '💬', label: 'Inbox' },
  { id: 'profile', icon: '🔥', label: 'Profile & Streak', short: 'Me' },
];
const SEEKER_SCREENS = { today: Today, perfect: Perfect, scroll: Doomscroll, career: Career, inbox: Inbox, profile: Profile };

const ACTIONS = {
  tab: (el) => setTab(el.dataset.tab),
  logo: () => leave(),
  mute: () => toggleMute(),
  ...Welcome.actions,
  ...Today.actions,
  ...Perfect.actions,
  ...Doomscroll.actions,
  ...Career.actions,
  ...Inbox.actions,
  ...Profile.actions,
  ...Business.actions,
};

const root = document.getElementById('app');
let mounted = null; // { key, screen }

function seekerPage(screen) {
  const p = state.seeker;
  const st = streak();
  const lv = level();
  const f = fieldOf(p.field);
  const nav = SEEKER_TABS.map((t) => (t.id === 'inbox' ? { ...t, badge: state.inbox.length + state.saved.length || 0 } : t));
  const headerRight = `
    <button class="pill fx streak-pill ${st.doneToday ? 'lit' : st.atRisk ? 'risk' : ''}" data-action="tab" data-tab="profile">🔥 ${st.current}</button>
    <span class="pill">⭐ Lv ${lv}</span>`;
  const sidebarFooter = `
    <button class="card me-card fx" data-action="tab" data-tab="profile">
      <div class="row gap10">
        <div class="avatar">${esc(p.name.charAt(0).toUpperCase())}</div>
        <div class="grow"><b>${esc(p.name)}</b><div class="dim">${f.emoji} Level ${lv}</div></div>
      </div>
      ${bar(((p.xp % LEVEL_XP) / LEVEL_XP) * 100, 'var(--lime)', 6)}
      <div class="dim small">${p.xp % LEVEL_XP}/${LEVEL_XP} XP to level ${lv + 1}</div>
    </button>`;
  return shell({ nav, tab: state.tab, headerRight, sidebarFooter, body: screen.render(), fullBleed: !!screen.fullBleed });
}

function render() {
  let key, screen, html;
  if (state.mode === 'seeker' && state.seeker) {
    ensurePlan();
    screen = SEEKER_SCREENS[state.tab] || Today;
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
  const scrollTop = sameScreen ? document.getElementById('content')?.scrollTop : 0;
  const focusedId = document.activeElement?.id;
  if (!sameScreen) mounted?.screen.unmount?.();

  html = screen === Welcome || screen === Business ? screen.render() : seekerPage(screen);
  root.innerHTML = html;

  const content = document.getElementById('content');
  if (content && scrollTop) content.scrollTop = scrollTop;
  if (focusedId) document.getElementById(focusedId)?.focus();
  if (!sameScreen) screen.mount?.(root);
  mounted = { key, screen };
}

function refreshBadges() {
  const n = state.inbox.length + state.saved.length;
  document.querySelectorAll('[data-badge="inbox"]').forEach((b) => {
    b.textContent = n;
    b.classList.toggle('hidden', !n);
  });
}

// ---------------------------------------------------------------- event routing

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) fn(el, e);
});

document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-bind]');
  if (el) mounted?.screen.bind?.(el.dataset.bind, el.value);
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

