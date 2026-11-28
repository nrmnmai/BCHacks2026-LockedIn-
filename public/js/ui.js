// Small UI helpers shared by every screen: HTML escaping, reusable snippets, toasts, and VFX.
import { isMuted, play, setMuted } from './sfx.js';

/** Always escape anything that came from a user or an API before putting it in HTML. */
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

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

// ---------------------------------------------------------------- app frame

/**
 * The responsive frame: sidebar + top bar on desktop, header + bottom tabs on phones.
 * CSS decides which one shows, so the markup is the same everywhere.
 */
export function shell({ nav, tab, headerRight = '', sidebarFooter = '', body, fullBleed = false }) {
  const current = nav.find((n) => n.id === tab);
  const badge = (n) => (n.badge ? `<span class="badge" data-badge="${n.id}">${n.badge}</span>` : `<span class="badge hidden" data-badge="${n.id}"></span>`);
  return `
  <div class="shell">
    <aside class="sidebar">
      <button class="logo-btn" data-action="logo">${logo()}</button>
      <nav>
        ${nav
          .map(
            (n) => `<button class="nav-item fx ${n.id === tab ? 'on' : ''}" data-action="tab" data-tab="${n.id}">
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
          (n) => `<button class="tab fx ${n.id === tab ? 'on' : ''}" data-action="tab" data-tab="${n.id}">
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
