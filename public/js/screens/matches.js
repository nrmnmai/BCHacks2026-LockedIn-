// Perfect Matches (seeker): LockedIn offers moving through the 3-step process, the AI dream job, and roles that fit you.
import { ai, aiBadge } from '../ai.js';
import { PATHS } from '../career.js';
import { mascot } from '../mascot.js';
import { matchRole } from '../match.js';
import { mountMaps } from '../map.js';
import { coverStyle } from '../people.js';
import { reachable } from '../places.js';
import { state, roles, getBiz, getRole, myApps, now, meCandidate, acceptOffer, declineOffer, expressInterest, updateSeeker, setTarget } from '../store.js';
import { CALL_METHODS, nextSlots, slotLabel, callLink, callWhere, bookSlot, markCallDone } from '../store.js';
import { mapHTML } from '../map.js';
import { esc, avatar, mini, scoreBadge, stepper, timeLeft, burst } from '../ui.js';
import { openTest } from './test.js';
import { openInterview } from './interview.js';

let dreaming = false;
const ACTIVE = ['offered', 'matched', 'tested', 'interviewed', 'final', 'hired'];

function offerBody(a, biz) {
  const mgr = biz.manager?.name || 'the team';
  switch (a.stage) {
    case 'offered':
      return `<p>${esc(mgr)} thinks you're a great fit. Accept to start the 3-step process: <b>written test → AI interview → one final chat</b>. No 6-round marathons.</p>
        <div class="mt12">${mapHTML(state.seeker.city, state.seeker.km, state.seeker.remote, 120, { city: biz.city, label: biz.name })}</div>
        <div class="row between mt12 wrapx gap8"><span class="countdown">⏳ ${timeLeft(a.acceptBy - now())} to accept</span></div>
        <div class="btns"><button class="btn ghost fx" data-action="mDecline" data-id="${a.id}">Decline</button>
        <button class="btn fx" data-action="mAccept" data-id="${a.id}" data-sound="none">🔒 Accept LockedIn offer</button></div>`;
    case 'matched':
      return `<p><b>Step 1 · Written test.</b> About 10 minutes, written by AI for exactly the skills ${esc(biz.name)} needs.</p>
        <button class="btn fx" data-action="mTest" data-id="${a.id}">📝 Start the written test</button>`;
    case 'tested':
      return `<p>Test score: <b class="glow-lime">${a.test.score}%</b> (${a.test.correct}/${a.test.total}). <b>Step 2 · AI video interview.</b> Three questions about how you communicate, with your camera on.</p>
        <button class="btn fx" data-action="mInterview" data-id="${a.id}">🎥 Start the AI video interview</button>`;
    case 'interviewed':
      return `<p>Test <b>${a.test.score}</b> · Interview <b>${a.interview.score}</b> · Fit <b>${a.fit}</b> → overall <b class="glow-lime">${a.total}</b></p>
        <div class="waiting mt12">${mascot('think', 44)}<span>AI is ranking you against every candidate. ${esc(biz.name)} reviews the ranked list and picks who goes to the final round.</span></div>`;
    case 'final': {
      const inv = a.finalInvite || { slots: nextSlots(4), method: 'video', booked: null };
      if (a.final)
        return `<div class="waiting mt12">${mascot('happy', 44)}<span>Call done! ${esc(biz.name)} is deciding. On LockedIn you'll hear back either way.</span></div>`;
      if (!inv.booked)
        return `<p>🎯 <b>You made the final round!</b> Step 3 · one live ${esc(CALL_METHODS[inv.method].slice(2).toLowerCase())} with ${esc(mgr)}. It's the only live interview in the whole process. Pick a time:</p>
          <div class="slots">${inv.slots.map((ms) => `<button class="slot fx" data-action="mBook" data-id="${a.id}" data-t="${ms}" data-sound="none">${slotLabel(ms)}</button>`).join('')}</div>
          ${inv.note ? `<p class="dim mt8">“${esc(inv.note)}”</p>` : ''}`;
      return `<div class="booked mt12"><div class="h2">📅 ${slotLabel(inv.booked)}</div><div class="dim">${esc(CALL_METHODS[inv.method])} with ${esc(mgr)} · ${esc(biz.name)} · 30 min</div>
        <div class="mt8">${esc(callWhere(a))}</div></div>
        <div class="btns">${inv.method === 'video' ? `<a class="btn fx" href="${callLink(a)}" target="_blank" rel="noopener noreferrer" data-sound="send">🎥 Join video call</a>` : ''}
        <button class="btn ghost fx" data-action="mIcs" data-id="${a.id}">📆 Add to calendar</button></div>
        ${a.simulatedEmployer ? `<button class="chip fx mt12" data-action="mCallDone" data-id="${a.id}">Demo: mark the call as done</button>` : `<p class="dim small mt8">After the call, ${esc(biz.name)} will let you know either way. No ghosting.</p>`}`;
    }
    case 'hired':
      return `<div class="hired-banner">${mascot('cheer', 56, 'bounce')}<div><b>You're hired! 🎉</b><div class="dim">${Math.max(1, Math.round((a.hiredAt - a.offeredAt) / 86400000))} day(s) from offer to hire, with 1 human interview.</div></div></div>`;
  }
  return '';
}

function offerCard(a) {
  const biz = getBiz(a.bizId);
  if (!biz) return '';
  return `
  <div class="card offer-card ${a.stage === 'offered' ? 'lit' : ''} ${a.stage === 'hired' ? 'hired' : ''}">
    <div class="cover" style="${coverStyle(biz.name, 900, 260)}"><div class="cover-fade"></div>
      <div class="cover-logo">${biz.logo}</div>
    </div>
    <div class="match-head mt12">
      <div class="grow"><div class="h2">${esc(a.roleTitle)}</div><div class="dim">${esc(biz.name)} · 📍 ${esc(biz.city || biz.location)}</div></div>
      <div class="row gap8">${biz.manager ? avatar(biz.manager.photo, biz.manager.name, 36) : ''}${scoreBadge(a.fit)}</div>
    </div>
    ${stepper(a.stage)}
    ${offerBody(a, biz)}
  </div>`;
}

function dreamCard() {
  const d = state.seeker.dreamJob;
  if (dreaming)
    return `<div class="card dream"><div class="row gap16">${mascot('think', 70, 'bob')}<div><div class="h2">Designing your dream job…</div><div class="dim">Reading your skills, work style, location and goals.</div></div></div></div>`;
  if (!d)
    return `<div class="card dream"><div class="row gap16 wrapx">${mascot('wink', 70)}<div class="grow"><div class="h2">What's your dream job, really?</div>
      <div class="dim">AI designs the role that fits your verified skills, how you like to work, and where you want to be. Then we hunt for it.</div></div>
      <button class="btn fx" style="width:auto" data-action="mDream">✨ Design my dream job</button></div></div>`;
  return `<div class="card dream lit">
    <div class="row between wrapx gap8"><span class="label glow-lime">✨ Your dream job ${aiBadge(d)}</span><button class="chip fx" data-action="mDream">↻ Regenerate</button></div>
    <div class="dream-title">${esc(d.title)}</div>
    <div class="dim">${esc(d.companyType)} · ${esc(d.where)} · ${esc(d.pay)}</div>
    <p class="mt12">${esc(d.pitch)}</p>
    <div class="grid2 mt8">
      <div><div class="label mt8">A day in the life</div><ul class="ticks">${(d.dayInLife || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div><div class="label mt8">Why you</div><ul class="ticks">${(d.whyYou || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    </div>
    ${(d.skillsToBuild || []).length ? `<div class="label mt12">Skills to build</div><div class="tags">${d.skillsToBuild.map((s) => `<span class="tag warn">${esc(s.skill)} → L${s.level}</span>`).join('')}</div>` : ''}
    <div class="btns mt8"><button class="btn ghost fx" data-action="tab" data-tab="career">See my career path</button>
    <button class="btn fx" data-action="mDreamStar">🧭 Make it my north star</button></div>
  </div>`;
}

function roleCard({ role, biz, m, reach, app }) {
  return `
  <div class="card role-card ${m.score >= 75 ? 'lit' : ''}">
    <div class="cover sm" style="${coverStyle(biz.name + role.title, 700, 200)}"><div class="cover-fade"></div><div class="cover-logo">${biz.logo}</div></div>
    <div class="match-head mt12">
      <div class="grow"><div class="h2">${esc(role.title)}</div><div class="dim">${esc(biz.name)}${biz.verified ? ' ✔︎' : ''}</div></div>
      ${scoreBadge(m.score)}
    </div>
    <p class="mt8">${esc(role.blurb)}</p>
    <div class="tags"><span class="tag">${esc(role.pay)}</span><span class="tag ${reach.ok ? '' : 'warn'}">${reach.label}</span>${biz.perk ? `<span class="tag">✅ ${esc(biz.perk)}</span>` : ''}</div>
    <div class="row gap12 mt12">${mini('Skills', m.skillScore)}${mini('Culture', m.cultureScore ?? 0)}</div>
    ${m.gaps.length ? `<button class="gap-note" data-action="tab" data-tab="today">🎯 Close the gap: ${esc(m.gaps.map((g) => `${g.skill} L${Math.floor(g.have)}→${g.need}`).join(', '))}</button>` : ''}
    ${
      app
        ? `<button class="btn locked fx" data-action="tab" data-tab="matches">${app.stage === 'interested' ? '👋 Interest sent · they reply to everyone' : '🔒 In progress · see your offers above'}</button>`
        : `<button class="btn fx" data-action="mInterest" data-role="${esc(role.id)}" data-sound="none">👋 I'm interested</button>`
    }
  </div>`;
}

/** Download a calendar file (.ics) for the booked final call. Works with Google, Outlook and Apple calendars. */
function downloadIcs(a) {
  const biz = getBiz(a.bizId);
  const inv = a.finalInvite;
  const start = new Date(inv.booked);
  const end = new Date(start.getTime() + 30 * 60000);
  const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const where = inv.method === 'video' ? callLink(a) : inv.details || (inv.method === 'person' ? biz.city || '' : 'Phone call');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LockedIn//EN',
    'BEGIN:VEVENT',
    `UID:${a.id}@lockedin`,
    `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(start)}`,
    `DTEND:${f(end)}`,
    `SUMMARY:Final interview: ${a.roleTitle} · ${biz.name}`,
    `DESCRIPTION:${CALL_METHODS[inv.method].slice(2)} with ${biz.manager?.name || biz.name}. Booked on LockedIn.`,
    `LOCATION:${where}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'lockedin-final-interview.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function render() {
  const me = meCandidate();
  const apps = myApps().filter((a) => ACTIVE.includes(a.stage)).sort((a, b) => ACTIVE.indexOf(a.stage) - ACTIVE.indexOf(b.stage));
  const list = roles()
    .map((role) => {
      const biz = getBiz(role.businessId);
      if (!biz) return null;
      const app = myApps().find((a) => a.roleId === role.id && !['declined', 'expired', 'superseded'].includes(a.stage));
      return { role, biz, m: matchRole(me, role.skills, biz), reach: reachable(me, biz), app };
    })
    .filter(Boolean)
    .sort((a, b) => b.reach.ok - a.reach.ok || b.m.score - a.m.score);

  return `
    <div class="page-head">
      <div><h1 class="h1">Perfect Matches 💚</h1>
      <p class="dim" style="max-width:640px">Businesses here describe exactly what they need and how they work. A match means 3 short steps, not 6 interviews.</p></div>
    </div>

    <div class="section">Your LockedIn offers</div>
    ${
      apps.length
        ? `<div class="grid2">${apps.map(offerCard).join('')}</div>`
        : `<div class="card empty">${mascot('sleepy', 60)}<div><b>No offers yet</b><div class="dim">Tap “I'm interested” on a role below, or keep grinding. Employers' Soul Searches find you.</div></div></div>`
    }

    <div class="section">Your dream job</div>
    ${dreamCard()}

    <div class="section">Roles that fit you</div>
    <div class="grid2">${list.map(roleCard).join('')}</div>`;
}

export function mount(root) {
  mountMaps(root);
}

export const actions = {
  mAccept: (el) => {
    burst(el);
    acceptOffer(el.dataset.id);
  },
  mDecline: (el) => confirm('Decline this offer?') && declineOffer(el.dataset.id),
  mTest: (el) => openTest(state.apps.find((a) => a.id === el.dataset.id)),
  mInterview: (el) => openInterview(state.apps.find((a) => a.id === el.dataset.id), 'comms'),
  mBook: (el) => {
    burst(el);
    bookSlot(el.dataset.id, Number(el.dataset.t));
  },
  mCallDone: (el) => markCallDone(el.dataset.id, 4),
  mIcs: (el) => downloadIcs(state.apps.find((a) => a.id === el.dataset.id)),
  mInterest: (el) => {
    burst(el);
    expressInterest(el.dataset.role);
  },
  mDream: async () => {
    const p = state.seeker;
    dreaming = true;
    updateSeeker({});
    const res = await ai('dreamJob', { field: p.field, skills: p.skills, traits: p.traits, city: p.city, km: p.km, remote: p.remote, headline: p.resume.headline, summary: p.resume.summary, target: p.target });
    dreaming = false;
    updateSeeker({ dreamJob: res });
  },
  mDreamStar: () => {
    const p = state.seeker;
    const path = PATHS[p.field];
    const title = (p.dreamJob?.title || '').toLowerCase();
    let i = path.findIndex((s) => s.title.toLowerCase() === title || title.includes(s.title.toLowerCase().split(' ')[0]));
    if (i < 0) i = path.length - 1;
    setTarget(i);
  },
};

export { getRole };
