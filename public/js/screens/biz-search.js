// Soul Search (employer): describe your vision → AI builds the ideal profile → LockFit finds the people → send offers.
import { ai, aiBadge } from '../ai.js';
import { TRAITS } from '../data.js';
import { lockfit, puzzleLoader } from '../lockfit.js';
import { mascot } from '../mascot.js';
import { matchRole } from '../match.js';
import { reachable } from '../places.js';
import { state, allCandidates, appsFor, createSearch, deleteSearch, sendOffers, commit, ACCEPT_DAYS } from '../store.js';
import { esc, avatar, mini, scoreBadge, stagePill, burst } from '../ui.js';
import { openCandidate } from './shared.js';

let phase = 'compose'; // compose | searching | results
let currentId = null;
let vision = '';
let pay = '';
const picked = new Set();

const EXAMPLES = [
  'A frontend developer who loves design, moves fast, and can own our customer dashboard end to end.',
  'A calm, caring nurse for our community clinic who explains things clearly to worried families.',
  'A hungry salesperson who closes deals but treats customers like friends. Remote is fine.',
  'An apprentice electrician who takes safety seriously and wants to learn from a senior mentor.',
];

export function bind(key, value) {
  if (key === 'vision') vision = value;
  if (key === 'pay') pay = value;
  const b = document.querySelector('[data-action="sStart"]');
  if (b) b.disabled = vision.trim().length < 12;
}

const current = () => state.searches.find((s) => s.id === currentId);

/** Everyone ranked for a search: skills from the profile, culture vs the vision's traits blended with the team's. */
export function rankFor(search) {
  const biz = state.myBiz;
  const blended = Object.fromEntries(TRAITS.map((t) => [t, Math.round(((search.profile.traits?.[t] ?? 3) + (biz.traits?.[t] ?? 3)) / 2)]));
  return allCandidates()
    .map((c) => {
      const m = matchRole(c, search.profile.skills, { ...biz, traits: blended });
      const reach = search.profile.remoteOk && c.remote ? { ok: true, label: '🌐 Remote OK' } : reachable(c, biz);
      return { c, m, reach };
    })
    .sort((a, b) => b.reach.ok - a.reach.ok || b.m.score - a.m.score);
}

function compose() {
  const past = state.searches;
  return `
  <div class="card soul-hero">
    <div class="row gap16 wrapx">
      ${mascot('happy', 90, 'bob')}
      <div class="grow">
        <div class="label glow-lime">🔮 Soul Search</div>
        <h1 class="soul-title">Describe your vision. We'll find the person who completes it.</h1>
        <p class="dim">Say what you're building and who you need, in plain words. AI turns it into an ideal candidate profile, and LockFit finds real people who match: skills, culture, and location.</p>
      </div>
    </div>
    <textarea class="input vision" id="s-vision" data-bind="vision" placeholder="e.g. We're a small team building a logistics app. We need someone who…">${esc(vision)}</textarea>
    <div class="chips">${EXAMPLES.map((e, i) => `<button class="chip fx" data-action="sExample" data-i="${i}">💡 ${esc(e.slice(0, 42))}…</button>`).join('')}</div>
    <div class="row gap12 mt12 wrapx">
      <input class="input" id="s-pay" data-bind="pay" placeholder="Pay range (shown on the offer), e.g. $80-100k" value="${esc(pay)}" style="flex:1;min-width:220px;margin:0">
      <button class="btn fx" style="width:auto;margin:0;padding:13px 26px" data-action="sStart" data-sound="none" ${vision.trim().length < 12 ? 'disabled' : ''}>🔮 Start Soul Search</button>
    </div>
  </div>
  ${
    past.length
      ? `<div class="section">Your searches</div><div class="grid2">${past
          .map((s) => {
            const apps = appsFor(s.id);
            return `<button class="card fx" data-action="sOpen" data-id="${s.id}">
              <div class="row between"><b>${esc(s.profile.title)}</b><span class="dim small">${apps.length} offer${apps.length === 1 ? '' : 's'}</span></div>
              <div class="dim mt4">“${esc(s.vision.slice(0, 110))}${s.vision.length > 110 ? '…' : ''}”</div></button>`;
          })
          .join('')}</div>`
      : ''
  }`;
}

function idealCard(s) {
  const p = s.profile;
  return `
  <div class="card ideal lit">
    <div class="row between wrapx gap8"><span class="label glow-lime">The person you're looking for ${aiBadge(p)}</span>
      <span class="row gap8"><button class="chip fx" data-action="sNew">+ New search</button><button class="chip fx" data-action="sDelete" data-id="${s.id}">🗑</button></span></div>
    <div class="ideal-title">${esc(p.title)}</div>
    <p class="dim">${esc(p.summary)}</p>
    <p class="mt12 persona">“${esc(p.persona)}”</p>
    <div class="grid2 mt8">
      <div><div class="label mt8">Must-have skills</div><div class="tags">${Object.entries(p.skills).map(([k, v]) => `<span class="tag lime">${esc(k)} · L${v}</span>`).join('')}</div></div>
      <div><div class="label mt8">Work style</div><div class="tags">${TRAITS.map((t) => `<span class="tag">${t} ${p.traits?.[t] ?? 3}/5</span>`).join('')}${p.remoteOk ? '<span class="tag">🌐 Remote OK</span>' : ''}</div></div>
    </div>
  </div>`;
}

function candCard({ c, m, reach }, s) {
  const app = appsFor(s.id).find((a) => a.candId === c.id);
  const sel = picked.has(c.id);
  return `
  <div class="card cand ${sel ? 'picked' : ''} ${c.isMe ? 'me' : ''}">
    <div class="match-head">
      ${avatar(c.photo, c.name, 52, 'ring')}
      <div class="grow"><div class="h2">${esc(c.name)} ${c.isMe ? '<span class="tag lime">You</span>' : ''}</div><div class="dim">${esc(c.headline)}</div></div>
      <div class="lockfit-score" style="--c:${m.score >= 75 ? 'var(--lime)' : m.score >= 55 ? 'var(--warn)' : 'var(--bad)'}"><b>${m.score}%</b><span>LockFit</span></div>
    </div>
    <div class="tags"><span class="tag ${reach.ok ? '' : 'warn'}">${reach.label}</span>${m.strengths.slice(0, 2).map((x) => `<span class="tag lime">✓ ${esc(x)}</span>`).join('')}${m.gaps.slice(0, 1).map((g) => `<span class="tag warn">△ ${esc(g.skill)}</span>`).join('')}</div>
    <div class="row gap12 mt12">${mini('Skills', m.skillScore)}${mini('Culture', m.cultureScore ?? 0)}</div>
    <div class="btns">
      <button class="btn ghost fx" data-action="sProfile" data-id="${c.id}">View profile</button>
      ${
        app
          ? `<div class="btn locked">${stagePill(app.stage)}</div>`
          : `<button class="btn fx ${sel ? 'ghost' : ''}" data-action="sPick" data-id="${c.id}" data-sound="none">${sel ? '✓ Selected' : '🧩 Select'}</button>`
      }
    </div>
  </div>`;
}

function results() {
  const s = current();
  if (!s) {
    phase = 'compose';
    return compose();
  }
  const ranked = rankFor(s);
  const inArea = ranked.filter((r) => r.reach.ok);
  const outArea = ranked.filter((r) => !r.reach.ok);
  return `
  ${idealCard(s)}
  <div class="section">LockFit candidates · ${inArea.length} in your area</div>
  <div class="grid2">${inArea.map((r) => candCard(r, s)).join('')}</div>
  ${outArea.length ? `<div class="section">Outside your hiring radius · ${outArea.length}</div><div class="grid2">${outArea.slice(0, 4).map((r) => candCard(r, s)).join('')}</div>` : ''}
  <div class="send-bar ${picked.size ? 'show' : ''}">
    <span><b>${picked.size}</b> selected · they get ${ACCEPT_DAYS} days to accept</span>
    <button class="btn fx" style="width:auto;margin:0" data-action="sSend" data-sound="none">🧩 Send LockedIn offers</button>
  </div>`;
}

export function render() {
  if (phase === 'searching')
    return `<div class="card searching">${puzzleLoader('Reading your vision · building the ideal profile · scanning every open-to-work profile…')}${mascot('think', 80, 'bob')}</div>`;
  return phase === 'results' ? results() : compose();
}

export const actions = {
  sExample: (el) => {
    vision = EXAMPLES[Number(el.dataset.i)];
    commit();
  },
  sStart: async () => {
    if (vision.trim().length < 12) return;
    phase = 'searching';
    commit();
    const [profile] = await Promise.all([ai('soulSearch', { vision, field: state.myBiz.field, city: state.myBiz.city }), new Promise((r) => setTimeout(r, 1800))]);
    currentId = createSearch(vision.trim(), profile, pay.trim());
    picked.clear();
    const top = rankFor(current()).filter((r) => r.reach.ok);
    top.slice(0, 3).forEach((r) => picked.add(r.c.id));
    phase = 'results';
    vision = '';
    commit();
    await lockfit({
      title: 'LockFit found your people',
      sub: `${top.length} candidates match “${profile.title}”. We pre-selected the top 3 for you.`,
      leftImg: top[0]?.c.photo,
      rightEmoji: state.myBiz.logo,
      cta: 'Show me',
    });
  },
  sOpen: (el) => {
    currentId = el.dataset.id;
    picked.clear();
    phase = 'results';
    commit();
  },
  sNew: () => {
    phase = 'compose';
    commit();
  },
  sDelete: (el) => {
    if (!confirm('Delete this search and its offers?')) return;
    deleteSearch(el.dataset.id);
    phase = 'compose';
  },
  sPick: (el) => {
    const id = el.dataset.id;
    if (picked.has(id)) picked.delete(id);
    else {
      picked.add(id);
      burst(el);
    }
    commit();
  },
  sProfile: (el) => {
    const s = current();
    const r = rankFor(s).find((x) => x.c.id === el.dataset.id);
    const m = openCandidate(r.c, {
      note: `<div class="row gap12 modal-note"><div class="lockfit-score" style="--c:var(--lime)"><b>${r.m.score}%</b><span>LockFit</span></div><div class="dim">for <b>${esc(s.profile.title)}</b> · ${r.reach.label}</div></div>`,
      actions: appsFor(s.id).some((a) => a.candId === r.c.id) ? '' : `<button class="btn fx" data-offer-one="${r.c.id}">🧩 Send LockedIn offer</button>`,
    });
    m.querySelector('[data-offer-one]')?.addEventListener('click', () => {
      sendOffers(s.id, [r.c.id]);
      m.close();
    });
  },
  sSend: () => {
    if (!picked.size) return;
    sendOffers(currentId, [...picked]);
    picked.clear();
    commit();
  },
};

export const resetSearchView = () => {
  phase = state.searches.length ? phase : 'compose';
};
