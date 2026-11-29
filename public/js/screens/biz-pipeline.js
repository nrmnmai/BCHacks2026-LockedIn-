// Pipeline (employer): every Soul Search's candidates moving through the 3 steps, with the AI-ranked shortlist.
import { ai, aiBadge } from '../ai.js';
import { mascot } from '../mascot.js';
import { state, appsFor, candById, now, DAY, ACCEPT_DAYS, inviteFinal, hire, passOn, sendOffers, skipDay, setRankNotes, commit } from '../store.js';
import { esc, avatar, stagePill, timeLeft, bar } from '../ui.js';
import { openCandidate } from './shared.js';

let selected = null;
let ranking = false;
let lastRankKey = '';

const search = () => state.searches.find((s) => s.id === selected) || state.searches[0];

function shortlistRow(a, i) {
  const c = candById(a.candId);
  const actions =
    a.stage === 'interviewed'
      ? `<button class="btn fx" data-action="pFinal" data-id="${a.id}">🎯 Send final interview</button>`
      : a.stage === 'final'
      ? a.final
        ? `<div class="btns"><button class="btn ghost fx" data-action="pPass" data-id="${a.id}">Pass</button><button class="btn fx" data-action="pHire" data-id="${a.id}" data-sound="none">🎉 Hire</button></div>`
        : `<div class="waiting">${mascot('think', 36)}<span>${c.isMe ? 'Waiting for you to do the final interview (switch to the job-seeker side)' : 'Final culture interview in progress…'}</span></div>`
      : a.stage === 'hired'
      ? `<div class="btn locked">🎉 Hired · on your team</div>`
      : '';
  return `
  <div class="card rank-row ${i === 0 && a.stage !== 'hired' ? 'lit' : ''}">
    <div class="rank-num">#${i + 1}</div>
    ${avatar(c.photo, c.name, 54, 'ring')}
    <div class="grow">
      <div class="row gap8 wrapx"><b>${esc(c.name)}</b>${c.isMe ? '<span class="tag lime">You</span>' : ''}${stagePill(a.stage)}</div>
      <div class="breakdown">
        <span>📝 Test <b>${a.test?.score ?? '–'}</b></span><span>🎥 Interview <b>${a.interview?.score ?? '–'}</b></span><span>🧩 Fit <b>${a.fit}</b></span>${a.final ? `<span>🤝 Culture <b>${a.final.score}</b></span>` : ''}
      </div>
      ${a.note ? `<div class="ai-note">✨ ${esc(a.note)}</div>` : ''}
      <div class="row gap8 mt8"><button class="chip fx" data-action="pProfile" data-id="${a.candId}">View profile</button></div>
      ${actions}
    </div>
    <div class="total" style="--c:${a.total >= 75 ? 'var(--lime)' : a.total >= 55 ? 'var(--warn)' : 'var(--bad)'}"><b>${a.total}</b><span>overall</span></div>
  </div>`;
}

function progressRow(a) {
  const c = candById(a.candId);
  const sub =
    a.stage === 'offered'
      ? `⏳ ${timeLeft(a.acceptBy - now())} to accept`
      : a.stage === 'matched'
      ? '📝 Taking the written test'
      : a.stage === 'tested'
      ? `📝 Test ${a.test.score} · 🎥 AI interview next`
      : '';
  return `<div class="prog-row">${avatar(c.photo, c.name, 38)}<div class="grow"><b>${esc(c.name)}</b>${c.isMe ? ' <span class="tag lime">You</span>' : ''}<div class="dim small">${sub}</div></div>${stagePill(a.stage)}</div>`;
}

export function render() {
  const s = search();
  if (!s)
    return `<h1 class="h1">Pipeline</h1><div class="card empty">${mascot('sleepy', 64)}<div><b>No searches yet</b>
      <div class="dim">Start a Soul Search, send LockedIn offers, and candidates show up here, ranked by AI.</div>
      <button class="btn fx" style="width:auto" data-action="tab" data-tab="search">🔮 Start a Soul Search</button></div></div>`;
  selected = s.id;
  const apps = appsFor(s.id);
  const shortlist = apps.filter((a) => ['interviewed', 'final', 'hired'].includes(a.stage)).sort((a, b) => (b.total || 0) - (a.total || 0));
  const progress = apps.filter((a) => ['offered', 'matched', 'tested'].includes(a.stage));
  const interested = apps.filter((a) => a.stage === 'interested');
  const closed = apps.filter((a) => ['declined', 'expired', 'passed'].includes(a.stage));
  const firstOffer = Math.min(...apps.filter((a) => a.offeredAt).map((a) => a.offeredAt), now());
  const day = Math.min(ACCEPT_DAYS, Math.floor((now() - firstOffer) / DAY) + 1);
  const hired = apps.find((a) => a.stage === 'hired');

  return `
    <div class="page-head"><div><h1 class="h1">Pipeline</h1><p class="dim">Offer → test → AI interview → AI ranking → one final interview. That's it.</p></div></div>
    <div class="chips">${state.searches.map((x) => `<button class="chip fx ${x.id === s.id ? 'on' : ''}" data-action="pSelect" data-id="${x.id}">${esc(x.profile.title)}</button>`).join('')}</div>

    <div class="card timeline-card">
      <div class="row between wrapx gap8">
        <div><div class="label">Offer window</div><div class="h2">${hired ? `🎉 Hired in ${Math.max(1, Math.round((hired.hiredAt - hired.offeredAt) / DAY))} day(s) · 1 human interview` : `Day ${day} of ${ACCEPT_DAYS}`}</div></div>
        <button class="btn ghost fx" style="width:auto;margin:0" data-action="pSkip">⏩ Skip ahead 1 day (demo)</button>
      </div>
      ${bar((day / ACCEPT_DAYS) * 100, hired ? 'var(--lime)' : 'var(--ice)', 8)}
      <div class="stage-counts">
        <span>🧩 Offers <b>${apps.filter((a) => a.offeredAt).length}</b></span>
        <span>🔒 Matched <b>${apps.filter((a) => ['matched', 'tested', 'interviewed', 'final', 'hired'].includes(a.stage)).length}</b></span>
        <span>🎥 Interviewed <b>${shortlist.length}</b></span>
        <span>🎯 Final <b>${apps.filter((a) => a.stage === 'final').length}</b></span>
      </div>
      <p class="dim small mt8">The ranked list keeps updating for ${ACCEPT_DAYS} days as more candidates finish their steps.</p>
    </div>

    <div class="split wide">
      <div>
        <div class="section">✨ AI-ranked shortlist ${ranking ? '<span class="dim">· AI is writing notes…</span>' : ''}</div>
        ${
          shortlist.length
            ? shortlist.map(shortlistRow).join('')
            : `<div class="card empty">${mascot('think', 56)}<div><b>Waiting for interviews</b><div class="dim">As candidates finish the test and AI interview, they appear here, ranked best to worst.</div></div></div>`
        }
      </div>
      <div>
        <div class="section">In progress · ${progress.length}</div>
        <div class="card">${progress.length ? progress.map(progressRow).join('') : '<p class="dim">Nobody mid-process right now.</p>'}</div>
        ${
          interested.length
            ? `<div class="section">👋 Interested in you · ${interested.length}</div><div class="card">${interested
                .map((a) => `${progressRow(a)}<button class="btn fx" data-action="pOfferInterested" data-id="${a.candId}">🧩 Send LockedIn offer</button>`)
                .join('')}</div>`
            : ''
        }
        ${closed.length ? `<div class="section">Closed · ${closed.length}</div><div class="card">${closed.map(progressRow).join('')}</div>` : ''}
      </div>
    </div>`;
}

/** Ask AI for one-line notes on newly interviewed candidates. */
async function ensureNotes() {
  const s = search();
  if (!s) return;
  const need = appsFor(s.id).filter((a) => a.total != null && !a.note);
  const key = need.map((a) => a.id).join(',');
  if (!need.length || ranking || key === lastRankKey) return;
  lastRankKey = key;
  ranking = true;
  const res = await ai('rankNotes', {
    title: s.profile.title,
    candidates: need.map((a) => ({ id: a.candId, name: candById(a.candId).name, test: a.test.score, interview: a.interview.score, fit: a.fit })),
  });
  ranking = false;
  setRankNotes(res.notes || {});
}

export function mount() {
  ensureNotes();
}
export function afterRender() {
  ensureNotes();
}

export const actions = {
  pSelect: (el) => {
    selected = el.dataset.id;
    commit();
  },
  pSkip: () => skipDay(),
  pFinal: (el) => inviteFinal(el.dataset.id),
  pHire: (el) => hire(el.dataset.id),
  pPass: (el) => confirm('Pass on this candidate? They’ll get kind feedback.') && passOn(el.dataset.id),
  pProfile: (el) => openCandidate(candById(el.dataset.id)),
  pOfferInterested: (el) => sendOffers(search().id, [el.dataset.id]),
};

export { aiBadge };
