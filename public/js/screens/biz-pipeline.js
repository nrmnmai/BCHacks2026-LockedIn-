// Pipeline (employer): every Soul Search's candidates moving through the 3 steps, with the AI-ranked shortlist.
import { ai, aiBadge } from '../ai.js';
import { mascot } from '../mascot.js';
import { state, appsFor, candById, now, DAY, ACCEPT_DAYS, inviteFinal, hire, passOn, sendOffers, skipDay, setRankNotes, commit } from '../store.js';
import { esc, avatar, stagePill, timeLeft, bar, modal, burst } from '../ui.js';
import { CALL_METHODS, nextSlots, slotLabel, callLink, markCallDone } from '../store.js';
import { openCandidate } from './shared.js';

let selected = null;
let ranking = false;
let lastRankKey = '';

const search = () => state.searches.find((s) => s.id === selected) || state.searches[0];

function shortlistRow(a, i) {
  const c = candById(a.candId);
  const inv = a.finalInvite;
  const actions =
    a.stage === 'interviewed'
      ? `<button class="btn fx" data-action="pFinal" data-id="${a.id}">📅 Invite to final interview</button>`
      : a.stage === 'final'
      ? a.final
        ? `<p class="dim mt8">✅ Call done · culture fit <b style="color:var(--text)">${a.final.rating ?? Math.round(a.final.score / 20)}/5</b>${a.final.notes ? ` · “${esc(a.final.notes)}”` : ''}</p>
           <div class="btns"><button class="btn ghost fx" data-action="pPass" data-id="${a.id}">Pass</button><button class="btn fx" data-action="pHire" data-id="${a.id}" data-sound="none">🎉 Hire</button></div>`
        : inv?.booked
        ? `<div class="booked mt8"><b>📅 ${slotLabel(inv.booked)}</b><div class="dim">${esc(CALL_METHODS[inv.method])} · 30 min</div></div>
           <div class="btns">${inv.method === 'video' ? `<a class="btn ghost fx" href="${callLink(a)}" target="_blank" rel="noopener noreferrer">🎥 Join call</a>` : ''}
           <button class="btn fx" data-action="pRate" data-id="${a.id}">✅ Call done · rate fit</button></div>`
        : `<div class="waiting mt8">${mascot('think', 36)}<span>Waiting for ${esc(c.name)} to pick one of ${inv?.slots?.length || 4} times${c.isMe ? ' (switch to the job-seeker side to book it)' : '…'}</span></div>`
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
      <div class="row gap8 mt8"><button class="chip fx" data-action="pProfile" data-id="${a.id}">📄 View resume</button></div>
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
  return `<div class="prog-row">${avatar(c.photo, c.name, 38)}<div class="grow"><b>${esc(c.name)}</b>${c.isMe ? ' <span class="tag lime">You</span>' : ''}<div class="dim small">${sub}</div></div>${stagePill(a.stage)}<button class="chip fx" data-action="pProfile" data-id="${a.id}" title="View resume">📄</button></div>`;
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

/** Popup: the candidate's resume, with their LockedIn scorecard for this role on top. */
function openResume(appId) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  const c = candById(a.candId);
  const box = (icon, label, v) => `<div class="sc-box"><span>${icon} ${label}</span><b>${v ?? '–'}</b></div>`;
  const note = `
    <div class="scorecard">
      <div class="row between wrapx gap8"><div class="label">LockedIn scorecard · ${esc(a.roleTitle)}</div>${stagePill(a.stage)}</div>
      <div class="sc-grid">
        ${box('🧩', 'Fit', a.fit)}${box('📝', 'Test', a.test ? `${a.test.score}` : null)}${box('🎥', 'Interview', a.interview?.score)}
        ${box('🤝', 'Culture', a.final?.rating ? `${a.final.rating}/5` : null)}${box('⭐', 'Overall', a.total)}
      </div>
      ${a.note ? `<div class="ai-note mt8">✨ ${esc(a.note)}</div>` : ''}
      ${a.interview?.feedback ? `<p class="dim mt8">🎥 Interview: ${esc(a.interview.feedback)}</p>` : ''}
      ${a.interview?.highlight ? `<p class="dim mt4">⭐ Best moment: “${esc(a.interview.highlight)}”</p>` : ''}
      ${a.final?.notes ? `<p class="dim mt4">🤝 Your call notes: “${esc(a.final.notes)}”</p>` : ''}
    </div>`;
  openCandidate(c, { note });
}

/** Popup: pick times + format for the one live interview. */
const DETAIL_HINTS = {
  video: 'Paste your Zoom / Google Meet / Teams link (leave blank and we’ll make one)',
  phone: 'Your phone number, e.g. (604) 555-0123',
  person: 'Meeting address, e.g. 123 Main St, Vancouver · 2nd floor',
};

function openInvite(appId) {
  const a = state.apps.find((x) => x.id === appId);
  const c = candById(a.candId);
  const slots = nextSlots(9);
  let method = 'video';
  const m = modal(`
    <div class="row gap12">${avatar(c.photo, c.name, 48, 'ring')}<div><div class="h2">Invite ${esc(c.name)} to the final interview</div>
      <div class="dim">The only live interview in the process. Offer a few times and they pick one.</div></div></div>
    <div class="label mt16">Format</div>
    <div class="chips" data-methods>${Object.entries(CALL_METHODS).map(([k, v]) => `<button class="chip fx ${k === method ? 'on' : ''}" data-m="${k}">${v}</button>`).join('')}</div>
    <div class="label mt16">Times to offer</div>
    <div class="slots">${slots.map((ms, i) => `<button class="slot fx ${i < 4 ? 'on' : ''}" data-t="${ms}">${slotLabel(ms)}</button>`).join('')}</div>
    <input class="input" data-details placeholder="${DETAIL_HINTS.video}">
    <textarea class="input" data-note placeholder="Optional note, e.g. You'll meet Riya and me. Totally casual!"></textarea>
    <button class="btn fx" data-send>📅 Send invite</button>`);
  m.addEventListener('click', (e) => {
    const mb = e.target.closest('[data-m]');
    if (mb) {
      method = mb.dataset.m;
      m.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b === mb));
      m.querySelector('[data-details]').placeholder = DETAIL_HINTS[method];
    }
    const sb = e.target.closest('.slot');
    if (sb) sb.classList.toggle('on');
    const send = e.target.closest('[data-send]');
    if (send) {
      const picked = [...m.querySelectorAll('.slot.on')].map((b) => Number(b.dataset.t));
      if (!picked.length) return;
      burst(send);
      inviteFinal(appId, { slots: picked, method, details: m.querySelector('[data-details]').value.trim(), note: m.querySelector('[data-note]').value.trim() });
      m.close();
    }
  });
}

/** Popup: after the live call, rate culture fit. */
function openRate(appId) {
  const a = state.apps.find((x) => x.id === appId);
  const c = candById(a.candId);
  const LABELS = ['Not a fit', 'Some doubts', 'Good', 'Great fit', 'Perfect fit'];
  let rating = 4;
  const m = modal(`
    <div class="row gap12">${avatar(c.photo, c.name, 48, 'ring')}<div><div class="h2">How did the call with ${esc(c.name)} go?</div><div class="dim">Rate culture and team fit. You'll hire or pass next.</div></div></div>
    <div class="rate mt16">${LABELS.map((l, i) => `<button class="fx ${i + 1 === rating ? 'on' : ''}" data-r="${i + 1}"><b>${i + 1}</b><span>${l}</span></button>`).join('')}</div>
    <textarea class="input" data-notes placeholder="Notes for your team (optional)"></textarea>
    <button class="btn fx" data-save>Save</button>`);
  m.addEventListener('click', (e) => {
    const rb = e.target.closest('[data-r]');
    if (rb) {
      rating = Number(rb.dataset.r);
      m.querySelectorAll('[data-r]').forEach((b) => b.classList.toggle('on', b === rb));
    }
    if (e.target.closest('[data-save]')) {
      markCallDone(appId, rating, m.querySelector('[data-notes]').value.trim());
      m.close();
    }
  });
}

export const actions = {
  pSelect: (el) => {
    selected = el.dataset.id;
    commit();
  },
  pSkip: () => skipDay(),
  pFinal: (el) => openInvite(el.dataset.id),
  pRate: (el) => openRate(el.dataset.id),
  pHire: (el) => hire(el.dataset.id),
  pPass: (el) => confirm('Pass on this candidate? They’ll get kind feedback.') && passOn(el.dataset.id),
  pProfile: (el) => openResume(el.dataset.id),
  pOfferInterested: (el) => sendOffers(search().id, [el.dataset.id]),
};

export { aiBadge };
