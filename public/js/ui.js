// Small UI helpers shared by every screen: HTML escaping, reusable snippets, toasts, and VFX.
import { isMuted, play, setMuted } from './sfx.js';

/** Always escape anything that came from a user or an API before putting it in HTML. */
/** Escape text for safe use inside HTML (element content or a quoted attribute). Use it on every string that
 *  didn't come from this codebase: names, job listings, AI replies, imported resumes. */
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Only http(s) links may become an href; anything else (javascript:, data:) becomes '#'. Pair with esc(). */
export const safeUrl = (u) => (/^https?:\/\//i.test(String(u ?? '').trim()) ? String(u).trim() : '#');

export const clamp = (n, a = 0, b = 100) => Math.max(a, Math.min(b, n));
export const scoreColor = (s) => (s >= 75 ? 'var(--lime)' : s >= 55 ? 'var(--warn)' : 'var(--bad)');

// ---------------------------------------------------------------- snippets (return HTML strings)

export const bar = (pct, color = 'var(--lime)', h = 8) =>
  `<div class="bar" style="height:${h}px"><i style="width:${clamp(pct)}%;--c:${color}"></i></div>`;

export const scoreBadge = (s) => `<div class="score" style="--c:${scoreColor(s)}">${s}%</div>`;

export const mini = (label, v) => `<div class="mini"><span class="dim">${esc(label)} ${v}%</span>${bar(v, 'var(--lime)', 6)}</div>`;

export const chip = (label, active, action, data = '') =>
  `<button class="chip fx ${active ? 'on' : ''}" data-action="${action}" ${data}>${esc(label)}</button>`;

export const tag = (label, lime) => `<span class="tag ${lime ? 'lime' : ''}">${esc(label)}</span>`;

export const logo = () => `<span class="logo">Locked<b>In</b> 🔒</span>`;

/** 1-5 scale picker, used for work style / team culture. */
export const scale = (value, action, key) =>
  `<div class="scale">${[1, 2, 3, 4, 5]
    .map((v) => `<button class="fx ${value === v ? 'on' : ''}" data-action="${action}" data-key="${esc(key)}" data-v="${v}">${v}</button>`)
    .join('')}</div>`;

export const muteButton = () => `<button class="pill fx" data-action="mute" data-sound="none">${isMuted() ? '🔇' : '🔊'}</button>`;

/** Round photo with an initial underneath (shown if the photo can't load). */
export const avatar = (src, name = '?', size = 40, cls = '') =>
  `<span class="av ${cls}" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px" data-i="${esc(String(name).charAt(0).toUpperCase())}">${
    src ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.remove()">` : ''
  }</span>`;

/** Hiring steps, shown on offers and in the pipeline. */
export const STEPS = [
  ['offered', 'Offer'],
  ['matched', 'LockFit'],
  ['tested', '1 · Test'],
  ['interviewed', '2 · AI interview'],
  ['final', '3 · Final'],
  ['hired', 'Hired'],
];
const ORDER = ['interested', 'offered', 'matched', 'tested', 'interviewed', 'final', 'hired'];
export const stageIndex = (stage) => ORDER.indexOf(stage) - 1;
export function stepper(stage) {
  const at = stageIndex(stage);
  return `<div class="stepper">${STEPS.map(
    ([, label], i) => `<div class="step ${i < at ? 'done' : i === at ? 'now' : ''}"><i></i><span>${label}</span></div>`
  ).join('')}</div>`;
}

export const STAGE_LABEL = {
  interested: ['👋 Interested', 'dim'],
  offered: ['🧩 Offer sent', 'ice'],
  matched: ['🔒 LockFit', 'lime'],
  tested: ['📝 Test done', 'lime'],
  interviewed: ['🎥 Interviewed', 'lime'],
  final: ['🎯 Final round', 'warn'],
  hired: ['🎉 Hired', 'lime'],
  declined: ['Declined', 'dim'],
  expired: ['Expired', 'dim'],
  passed: ['Passed', 'dim'],
};
export const stagePill = (stage) => {
  const [l, c] = STAGE_LABEL[stage] || [stage, 'dim'];
  return `<span class="stage-pill ${c}">${l}</span>`;
};

/** Countdown text like "2d 4h left". */
export function timeLeft(ms) {
  if (ms <= 0) return 'expired';
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return d ? `${d}d ${h}h left` : h ? `${h}h ${m}m left` : `${Math.max(1, m)}m left`;
}

// ---------------------------------------------------------------- modal

/** Open a centered popup in the overlay layer. Returns the element; closes on backdrop click or [data-close]. */
export function modal(html, cls = '') {
  const root = document.getElementById('overlay');
  const el = document.createElement('div');
  el.className = 'modal-wrap';
  el.innerHTML = `<div class="modal card ${cls}"><button class="modal-x fx" data-close>✕</button>${html}</div>`;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  const close = () => {
    el.classList.remove('in');
    setTimeout(() => el.remove(), 200);
  };
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('[data-close]')) close();
  });
  el.close = close;
  return el;
}

// ---------------------------------------------------------------- app frame

/**
 * The responsive frame: sidebar + top bar on desktop, header + bottom tabs on phones.
 * CSS decides which one shows, so the markup is the same everywhere.
 */
export function shell({ nav, tab, headerRight = '', sidebarFooter = '', body, fullBleed = false }) {
  const isOn = (n) => n.id === tab || (n.group || []).includes(tab);
  const current = nav.find(isOn);
  const badge = (n) => (n.badge ? `<span class="badge" data-badge="${n.id}">${n.badge}</span>` : `<span class="badge hidden" data-badge="${n.id}"></span>`);
  return `
  <div class="shell">
    <aside class="sidebar">
      <button class="logo-btn" data-action="logo">${logo()}</button>
      <nav>
        ${nav
          .map(
            (n) => `<button class="nav-item fx ${isOn(n) ? 'on' : ''}" data-action="tab" data-tab="${n.id}">
              <span class="ico">${n.icon}</span><span class="lbl">${esc(n.label)}</span>${badge(n)}</button>`
          )
          .join('')}
      </nav>
      <div class="sidebar-foot">${sidebarFooter}</div>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="logo-btn mobile-only" data-action="logo">${logo()}</button>
        <span class="crumb desktop-only">${current ? `${current.icon} ${esc(current.label)}` : ''}</span>
        <div class="top-right">${headerRight}${muteButton()}</div>
      </header>
      <main id="content" class="${fullBleed ? 'full' : 'page'}">${fullBleed ? body : `<div class="wrap">${body}</div>`}</main>
    </div>
    <nav class="tabbar">
      ${nav
        .map(
          (n) => `<button class="tab fx ${isOn(n) ? 'on' : ''}" data-action="tab" data-tab="${n.id}">
            <span class="ico">${n.icon}</span><span>${esc(n.short || n.label)}</span>${badge(n)}</button>`
        )
        .join('')}
    </nav>
  </div>`;
}

// ---------------------------------------------------------------- toast

let toastTimer;
export function toast(text) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth; // restart the animation
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ---------------------------------------------------------------- VFX

/** Ring of particles bursting out of an element (e.g. a checkbox). */
export function burst(el, color = 'var(--lime)') {
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  for (let i = 0; i < 12; i++) {
    const p = document.createElement('i');
    p.className = 'particle';
    const a = (i / 12) * Math.PI * 2;
    const d = 28 + (i % 3) * 10;
    p.style.cssText = `left:${cx}px;top:${cy}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;background:${i % 3 === 0 ? '#fff' : color}`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 700);
  }
}

/** "+20 XP" text that floats up from an element and fades. */
export function floatUp(el, text, color = 'var(--lime)') {
  const r = el.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = 'float-up';
  f.textContent = text;
  f.style.cssText = `left:${r.right - 90}px;top:${r.top + 6}px;color:${color}`;
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 950);
}

// ---------------------------------------------------------------- global feel: hover spotlight, cursor light, click sounds

export function initFx() {
  const light = document.getElementById('cursor-light');
  document.addEventListener('mousemove', (e) => {
    light?.style.setProperty('--cx', `${e.clientX}px`);
    light?.style.setProperty('--cy', `${e.clientY}px`);
    light?.classList.add('on');
    const el = e.target.closest?.('.fx, .card');
    if (el) {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
  });
  document.addEventListener('mouseleave', () => light?.classList.remove('on'));

  // Soft tap on anything clickable. Elements can choose a sound with data-sound="pop" or opt out with "none".
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.fx, a.btn');
    if (!el) return;
    const s = el.dataset.sound;
    if (s !== 'none') play(s || 'tap');
  });
}

export function toggleMute() {
  setMuted(!isMuted());
  if (!isMuted()) play('pop');
  document.querySelectorAll('[data-action="mute"]').forEach((b) => (b.textContent = isMuted() ? '🔇' : '🔊'));
}
