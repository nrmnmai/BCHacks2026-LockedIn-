// Pieces used on several screens: the resume/profile card, the location editor, and the candidate popup.
import { fieldOf, TRAIT_HINTS, TRAITS } from '../data.js';
import { CITY_NAMES, cityLabel, reachable } from '../places.js';
import { mapHTML, mountMaps } from '../map.js';
import { state, updateSeeker, updateBiz } from '../store.js';
import { esc, avatar, bar, modal } from '../ui.js';

/** A resume / profile as employers see it. Works for any candidate-shaped object. */
export function resumeHTML(c, { compact = false, extra = '', biz = null } = {}) {
  const f = fieldOf(c.field);
  const skills = Object.entries(c.skills || {})
    .filter(([, v]) => v >= 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, compact ? 4 : 6);
  const exp = c.experience || [];
  return `
  <div class="resume">
    <div class="resume-head">
      ${avatar(c.photo, c.name, compact ? 64 : 84, 'ring')}
      <div class="grow">
        <div class="resume-name">${esc(c.name)} ${c.isMe ? '<span class="tag lime">You</span>' : ''}</div>
        <div class="resume-headline">${esc(c.headline || '')}</div>
        <div class="dim mt4">${f.emoji} ${f.name} · 📍 ${esc(cityLabel(c.city || 'Vancouver'))}${c.remote ? ' · 🌐 open to remote' : ''} · ✅ open to work</div>
      </div>
    </div>
    ${c.summary ? `<p class="mt12">${esc(c.summary)}</p>` : ''}
    <div class="resume-grid">
      <div>
        <div class="label mt16">Experience</div>
        ${
          exp.length
            ? exp
                .map(
                  (e) => `<div class="exp">
              <div class="row between"><b>${esc(e.title)}</b><span class="dim small">${esc(e.years || '')}</span></div>
              <div class="dim">${esc(e.company || '')}</div>
              ${(e.bullets || []).length ? `<ul>${e.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
            </div>`
                )
                .join('')
            : '<p class="dim mt8">No experience added yet.</p>'
        }
        ${c.education ? `<div class="label mt16">Education</div><p class="mt4">${esc(c.education)}</p>` : ''}
      </div>
      <div>
        <div class="label mt16">Verified skills <span class="verified">✔ LockedIn verified</span></div>
        ${skills.map(([k, v]) => `<div class="mt8"><div class="row between small"><span>${esc(k)}</span><span class="dim">L${Number(v).toFixed(1)}</span></div>${bar((v / 5) * 100, 'var(--lime)', 5)}</div>`).join('')}
        ${
          compact
            ? ''
            : `<div class="label mt16">Work style</div>${TRAITS.map(
                (t) => `<div class="trait-row"><span>${t}</span><div class="trait-track"><i style="left:${(((c.traits?.[t] || 3) - 1) / 4) * 100}%"></i></div></div>`
              ).join('')}`
        }
        ${compact ? '' : `<div class="label mt16">Location</div>${mapHTML(c.city || 'Vancouver', c.km || 25, c.remote, 140, biz?.city ? { city: biz.city, label: biz.name } : null)}`}
      </div>
    </div>
    ${extra}
  </div>`;
}

/** Popup with a candidate's full profile. `actions` is extra HTML (buttons) for the bottom. */
export function openCandidate(c, { actions = '', note = '', biz = state.myBiz } = {}) {
  const el = modal(`${note}<div class="paper-sheet">${resumeHTML(c, { biz })}</div><div class="modal-actions">${actions}</div>`, 'wide');
  mountMaps(el);
  return el;
}

/** Editor for where someone is and how far they'll go. who = 'seeker' | 'biz'. */
export function locationCard(who) {
  const e = who === 'seeker' ? state.seeker : state.myBiz;
  const city = e.city || 'Vancouver';
  const kmv = e.km || 25;
  return `
  <div class="card">
    <div class="row between"><span class="label">${who === 'seeker' ? 'Where you want to work' : 'Where your team works'}</span><span class="dim small">Used for matching</span></div>
    <div class="mt12">${mapHTML(city, kmv, e.remote, 170)}</div>
    <div class="loc-controls">
      <select class="input" data-change="locCity" data-who="${who}">
        ${CITY_NAMES.map((n) => `<option ${n === city ? 'selected' : ''}>${n}</option>`).join('')}
      </select>
      <label class="dim small">${who === 'seeker' ? 'Willing to travel' : 'Hiring within'}: <b id="km-${who}">${kmv} km</b>
        <input type="range" min="5" max="150" step="5" value="${kmv}" data-change="locKm" data-who="${who}" class="range">
      </label>
      <button class="chip fx ${e.remote ? 'on' : ''}" data-action="locRemote" data-who="${who}">🌐 ${who === 'seeker' ? 'Open to remote' : 'Remote friendly'}</button>
    </div>
  </div>`;
}

const target = (who) => (who === 'seeker' ? updateSeeker : updateBiz);

export const actions = {
  locRemote: (el) => {
    const e = el.dataset.who === 'seeker' ? state.seeker : state.myBiz;
    target(el.dataset.who)({ remote: !e.remote });
  },
};

/** <select>/<input type=range> changes (wired in app.js via data-change). */
export const changes = {
  locCity: (el) => target(el.dataset.who)({ city: el.value }),
  locKm: (el) => target(el.dataset.who)({ km: Number(el.value) }),
};

/** Live label while dragging the slider. */
export function onSlide(el) {
  if (el.dataset.change === 'locKm') {
    const lbl = document.getElementById(`km-${el.dataset.who}`);
    if (lbl) lbl.textContent = `${el.value} km`;
  }
}

/** "📍 12 km away" style badge for a candidate vs a business. */
export const distanceTag = (cand, biz) => {
  const r = reachable(cand, biz);
  return `<span class="tag ${r.ok ? '' : 'warn'}">${r.label}</span>`;
};

export { TRAIT_HINTS };
