// Doomscroll: an infinite, full-screen, snap-scrolling feed of real job posts (like Reels / Shorts).
// This screen manages its own DOM so scrolling never gets reset by a re-render.
import { fieldOf } from '../data.js';
import { searchMarket } from '../jobs.js';
import { inferReq, matchRole } from '../match.js';
import { play } from '../sfx.js';
import { state, setTab, toggleSave } from '../store.js';
import { esc, safeUrl, scoreColor, toast, burst } from '../ui.js';

export const fullBleed = true;

const TINTS = ['#15230A', '#071E2C', '#21102A', '#2A1907', '#07251E', '#2A0B14', '#101B33'];

// Feed state survives switching tabs, so you come back to where you were.
let feed = null;
const newFeed = (field) => ({ field, page: 0, cursor: null, loading: false, loop: 0, jobs: [], live: false, source: '', idx: 0, count: 0 });

let reelsEl = null;
let ctl = null; // AbortController for listeners

function reelHTML(job, i) {
  const p = state.seeker;
  const m = matchRole(p, inferReq(`${job.title} ${job.description}`), null);
  const f = fieldOf(job.field) || fieldOf(p.field);
  const saved = state.saved.some((x) => x.id === job.id);
  const live = !!job.via; // sample listings have no source
  const tags = [
    ...m.strengths.map((x) => `<span class="tag lime">✓ ${esc(x.replace(/ \(L\d\)/, ''))}</span>`),
    ...m.gaps.map((g) => `<span class="tag warn">△ ${esc(g.skill)}</span>`),
  ].join('');
  return `
  <article class="reel" data-id="${esc(job.id)}" style="--tint:${TINTS[i % TINTS.length]}">
    <div class="bg">${f.emoji}</div>
    <div class="reel-top">
      <div class="co-avatar">${esc(job.company.charAt(0))}</div>
      <div class="grow"><b>${esc(job.company)}</b><div class="dim">📍 ${esc(job.location)}</div></div>
      <div class="fit-chip" style="--c:${scoreColor(m.score)}"><i></i>${m.score}% fit</div>
    </div>
    <div class="kicker ${live ? 'live' : ''}">${live ? `● REAL JOB · VIA ${esc((job.via || 'web').toUpperCase())}` : `${f.emoji} SAMPLE LISTING`}</div>
    <h2 class="reel-title">${esc(job.title)}</h2>
    <div><span class="pay">${esc(job.pay)}</span></div>
    <div class="about"><div class="kicker" style="margin-bottom:6px">ABOUT THE ROLE</div><p>${esc(job.description)}</p></div>
    <div class="tags mt12">${tags}</div>
    <a class="apply fx white" href="${esc(safeUrl(job.url))}" target="_blank" rel="noopener noreferrer" data-sound="send">${live ? `Apply on ${esc(job.via || 'site')} ↗` : 'Find this job on Adzuna ↗'}</a>
    ${i === 0 ? '<div class="hint">Swipe up for more ↑</div>' : ''}
    <div class="rail-btns">
      <button class="rail-btn ${saved ? 'saved' : ''}" data-action="dsSave" data-id="${esc(job.id)}" data-sound="none"><span>${saved ? '❤️' : '🤍'}</span>${saved ? 'Saved' : 'Save'}</button>
      <button class="rail-btn" data-action="tab" data-tab="today"><span>🎯</span>Train</button>
      <a class="rail-btn" href="${esc(safeUrl(job.url))}" target="_blank" rel="noopener noreferrer"><span>↗️</span>Open</a>
      <button class="rail-btn" data-action="dsSkip" data-id="${esc(job.id)}"><span>👎</span>Skip</button>
    </div>
    <div class="big-heart">❤️</div>
  </article>`;
}

const loaderHTML = `
  <article class="reel loader" id="ds-loader">
    <div><div class="spinner"></div><div class="dim">Loading more jobs…</div>
    <button class="btn ghost fx" data-action="tab" data-tab="today" style="width:auto;padding:12px 22px">Or go do today's grind 🌱</button></div>
  </article>`;

function appendJobs(jobs) {
  const loader = document.getElementById('ds-loader');
  const html = jobs.map((j) => reelHTML(j, feed.count++)).join('');
  loader.insertAdjacentHTML('beforebegin', html);
  updateNav();
}

async function loadMore() {
  if (feed.loading) return;
  feed.loading = true;
  const f = feed;
  let r = await searchMarket(f.field, f.page + 1, f.cursor);
  if (r.jobs.length === 0) {
    // Ran out: loop back to the start so the feed never ends.
    f.loop++;
    f.page = 0;
    f.cursor = null;
    r = await searchMarket(f.field, 1, null);
    r = { ...r, jobs: r.jobs.map((j) => ({ ...j, id: `${j.id}@${f.loop}` })) };
  }
  if (feed !== f) return; // field changed while loading
  f.page++;
  f.cursor = r.nextCursor;
  f.live = r.live;
  f.source = r.source;
  const seen = new Set(f.jobs.map((j) => j.id));
  const fresh = r.jobs.filter((j) => !seen.has(j.id));
  f.jobs.push(...fresh);
  if (reelsEl) appendJobs(fresh);
  f.loading = false;
}

function updateNav() {
  const n = document.querySelectorAll('.reel:not(.loader)').length;
  const pos = document.getElementById('ds-pos');
  if (pos) pos.textContent = `#${Math.min(feed.idx + 1, Math.max(n, 1))}`;
  const src = document.getElementById('ds-src');
  if (src) {
    src.textContent = feed.live ? `● ${feed.source}` : feed.source ? '● sample' : '';
    src.style.color = feed.live ? 'var(--lime)' : 'var(--warn)';
  }
  const up = document.getElementById('ds-up');
  if (up) up.disabled = feed.idx <= 0;
}

function go(i) {
  const h = reelsEl.clientHeight;
  const max = reelsEl.children.length - 1;
  const n = Math.max(0, Math.min(max, i));
  reelsEl.scrollTo({ top: n * h, behavior: 'smooth' });
}

function heart(reel) {
  const h = reel.querySelector('.big-heart');
  h.classList.remove('go');
  void h.offsetWidth;
  h.classList.add('go');
  const btn = reel.querySelector('[data-action="dsSave"]');
  if (btn) burst(btn, 'var(--pink)');
}

function saveFromReel(reel, forceOn) {
  const job = feed.jobs.find((j) => j.id === reel.dataset.id);
  if (!job) return;
  const isSaved = state.saved.some((x) => x.id === job.id);
  if (forceOn && isSaved) return heart(reel);
  const nowSaved = toggleSave(job);
  if (nowSaved) heart(reel);
}

export function render() {
  return `
  <div class="scroll-stage">
    <div class="player"><div class="reels" id="reels">${loaderHTML}</div></div>
    <div class="side-nav">
      <button class="arrow-btn fx" id="ds-up" data-action="dsUp">▲</button>
      <b class="dim" id="ds-pos">#1</b>
      <button class="arrow-btn fx" data-action="dsDown">▼</button>
      <span class="dim small" style="text-align:center">↑ ↓ keys</span>
      <span class="small" id="ds-src" style="text-align:center"></span>
    </div>
  </div>`;
}

export function mount() {
  reelsEl = document.getElementById('reels');
  ctl = new AbortController();
  const opts = { signal: ctl.signal };

  if (!feed || feed.field !== state.seeker.field) feed = newFeed(state.seeker.field);
  if (feed.jobs.length) {
    const jobs = feed.jobs;
    feed.count = 0;
    appendJobs(jobs);
    requestAnimationFrame(() => (reelsEl.scrollTop = feed.idx * reelsEl.clientHeight));
  } else {
    loadMore();
  }

  // Track which post is on screen; keep a few posts buffered ahead.
  reelsEl.addEventListener(
    'scroll',
    () => {
      const i = Math.round(reelsEl.scrollTop / reelsEl.clientHeight);
      if (i !== feed.idx) {
        feed.idx = i;
        play('swipe');
        updateNav();
      }
      if (i >= reelsEl.children.length - 5) loadMore();
    },
    opts
  );

  // Double-click (desktop) or double-tap (phone) to save, like Instagram.
  reelsEl.addEventListener(
    'dblclick',
    (e) => {
      if (e.target.closest('a, button')) return;
      const reel = e.target.closest('.reel:not(.loader)');
      if (reel) saveFromReel(reel, true);
    },
    opts
  );
  let lastTap = 0;
  reelsEl.addEventListener(
    'touchend',
    (e) => {
      if (e.target.closest('a, button')) return;
      const now = Date.now();
      if (now - lastTap < 300) {
        const reel = e.target.closest('.reel:not(.loader)');
        if (reel) saveFromReel(reel, true);
        e.preventDefault();
      }
      lastTap = now;
    },
    opts
  );

  // Arrow keys / J K like YouTube Shorts.
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.target.closest('input, textarea')) return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        go(feed.idx + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        go(feed.idx - 1);
      }
    },
    opts
  );
}

export function unmount() {
  ctl?.abort();
  reelsEl = null;
}

/** Called instead of a re-render (e.g. after saving): just refresh the heart buttons. */
export function update() {
  document.querySelectorAll('[data-action="dsSave"]').forEach((b) => {
    const saved = state.saved.some((x) => x.id === b.dataset.id);
    b.classList.toggle('saved', saved);
    b.innerHTML = `<span>${saved ? '❤️' : '🤍'}</span>${saved ? 'Saved' : 'Save'}`;
  });
}

export const actions = {
  dsSave: (el) => saveFromReel(el.closest('.reel'), false),
  dsSkip: (el) => {
    el.closest('.reel')?.remove();
    toast('👎 Fewer like this');
    updateNav();
  },
  dsUp: () => go(feed.idx - 1),
  dsDown: () => go(feed.idx + 1),
};
