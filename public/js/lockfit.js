// The "LockFit" moment: two puzzle pieces (person + company) slide together and lock with a glow.
import { play } from './sfx.js';
import { esc } from './ui.js';

const LEFT = 'M0 0 H100 V34 a16 16 0 1 1 0 32 V100 H0 Z';
const RIGHT = 'M0 0 H100 V100 H0 V66 a16 16 0 1 0 0 -32 Z';

/** Puzzle piece SVG with a photo (or emoji) inside. */
function piece(side, img, emoji, color) {
  const id = `pc${Math.random().toString(36).slice(2, 8)}`;
  const d = side === 'left' ? LEFT : RIGHT;
  const vb = side === 'left' ? '0 0 118 100' : '-18 0 118 100';
  // Emoji underneath; the photo is only attached once it has actually loaded (no broken-image icons offline).
  const inner = `<text x="50" y="64" font-size="44" text-anchor="middle">${emoji || ''}</text>
    ${img ? `<image data-src="${esc(img)}" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>` : ''}`;
  return `<svg class="piece ${side}" viewBox="${vb}" width="170" height="144">
    <defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs>
    <path d="${d}" fill="${color}"/>
    ${inner}
    <path d="${d}" fill="none" stroke="${color}" stroke-width="5"/>
  </svg>`;
}

/**
 * Full-screen lock-in animation. Resolves when dismissed.
 * opts: { title, sub, leftImg, leftEmoji, rightImg, rightEmoji, cta }
 */
export function lockfit(opts = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('overlay');
    const el = document.createElement('div');
    el.className = 'lockfit';
    el.innerHTML = `
      <div class="lockfit-stage">
        <div class="lockfit-pieces">
          ${piece('left', opts.leftImg, opts.leftEmoji || '🙋', '#c6ff3d')}
          ${piece('right', opts.rightImg, opts.rightEmoji || '🏢', '#5cc8ff')}
          <div class="lockfit-flash"></div>
        </div>
        <div class="lockfit-text">
          <div class="lockfit-kicker">🔒 LOCKFIT</div>
          <h2>${esc(opts.title || 'It’s a match!')}</h2>
          <p>${esc(opts.sub || '')}</p>
          <button class="btn fx" data-close>${esc(opts.cta || 'Continue')}</button>
        </div>
      </div>`;
    root.appendChild(el);
    el.querySelectorAll('image[data-src]').forEach((im) => {
      const pre = new Image();
      pre.onload = () => im.setAttribute('href', im.dataset.src);
      pre.src = im.dataset.src;
    });
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => {
      el.classList.add('locked');
      play('lock');
    }, 900);
    setTimeout(() => play('streak'), 1150);

    const close = () => {
      el.classList.add('out');
      setTimeout(() => {
        el.remove();
        resolve();
      }, 300);
    };
    el.querySelector('[data-close]').addEventListener('click', close);
    el.addEventListener('click', (e) => e.target === el && close());
  });
}

/** Small inline puzzle loader for "searching" states. */
export const puzzleLoader = (label = 'Finding your LockFit…') => `
  <div class="puzzle-loader">
    <div class="pl-pieces">
      <svg viewBox="0 0 118 100" class="pl left"><path d="${LEFT}" fill="#c6ff3d"/></svg>
      <svg viewBox="-18 0 118 100" class="pl right"><path d="${RIGHT}" fill="#5cc8ff"/></svg>
    </div>
    <div class="dim mt12">${esc(label)}</div>
  </div>`;
