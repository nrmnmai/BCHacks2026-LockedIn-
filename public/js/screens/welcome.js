// Landing page + sign-up for job seekers and businesses.
import { FIELDS } from '../data.js';
import { state, startSeeker, startBusiness, commit, DEFAULT_TRAITS } from '../store.js';
import { esc, logo, chip, avatar } from '../ui.js';
import { mascot } from '../mascot.js';
import { CITY_NAMES } from '../places.js';
import { CANDIDATES, PHOTO_CHOICES } from '../people.js';

const LOGOS = ['🏢', '🏥', '🛠️', '🎨', '☕', '📦', '🌱', '🚀'];
const FEATURES = [
  ['✅', 'Daily grind', 'A 5-minute to-do list built from your weakest skills. LeetCode, SBAR handoffs, sales objections, safety drills.'],
  ['🧭', 'Career path', 'A long-term goal, an AI dream job, a ladder of stages, and month, year, and 5-year goals.'],
  ['💚', 'Perfect Matches', 'Businesses that opted in, ranked on skills and culture. Every application gets a reply.'],
  ['📱', 'Doomscroll', 'Reels for jobs. Real listings, one at a time, with a fit score on every post.'],
];

let step = 'pick'; // 'pick' | 'seeker' | 'business'
const form = { name: '', field: 'tech', city: 'Vancouver', bName: '', bLoc: '', bAbout: '', bLogo: LOGOS[0], bField: 'business', bCity: 'Vancouver' };
let prefilled = false;

function prefill() {
  if (prefilled) return;
  prefilled = true;
  if (state.seeker) Object.assign(form, { name: state.seeker.name, field: state.seeker.field, city: state.seeker.city || 'Vancouver' });
  if (state.myBiz) Object.assign(form, { bName: state.myBiz.name, bLoc: state.myBiz.location, bAbout: state.myBiz.about, bLogo: state.myBiz.logo, bField: state.myBiz.field, bCity: state.myBiz.city || 'Vancouver' });
}

/** Typing in inputs updates the form and enables/disables the submit buttons without re-rendering. */
export function bind(key, value) {
  form[key] = value;
  document.querySelectorAll('[data-needs]').forEach((b) => (b.disabled = !String(form[b.dataset.needs]).trim()));
}

const fieldChips = (value, which) =>
  `<div class="chips">${FIELDS.map((f) => chip(`${f.emoji} ${f.name}`, value === f.id, 'wField', `data-f="${f.id}" data-which="${which}"`)).join('')}</div>`;

const citySelect = (key, value) =>
  `<select class="input" data-change="wCity" data-key="${key}">${CITY_NAMES.map((c) => `<option ${c === value ? 'selected' : ''}>${c}</option>`).join('')}</select>`;

function panel() {
  if (step === 'seeker')
    return `
    <div class="card">
      <div class="h2">What should we call you?</div>
      <input class="input" id="w-name" data-bind="name" data-enter="wStartSeeker" placeholder="Your name" value="${esc(form.name)}" autocomplete="given-name">
      <div class="h2 mt16">Where do you want to work?</div>
      ${citySelect('city', form.city)}
      <div class="h2 mt16">Your field</div>
      <div class="dim">Sets your daily tasks and job feed.</div>
      ${fieldChips(form.field, 'seeker')}
      <button class="btn fx" data-action="wStartSeeker" data-needs="name" ${form.name.trim() ? '' : 'disabled'}>Start grinding →</button>
      <button class="btn ghost fx" data-action="wStep" data-step="pick">Back</button>
    </div>`;

  if (step === 'business')
    return `
    <div class="card">
      <div class="h2">Your business</div>
      <input class="input" id="w-bname" data-bind="bName" placeholder="Business name" value="${esc(form.bName)}">
      ${citySelect('bCity', form.bCity)}
      <input class="input" id="w-bloc" data-bind="bLoc" placeholder="Work setup (e.g. Hybrid, 3 days in office)" value="${esc(form.bLoc)}">
      <textarea class="input" id="w-babout" data-bind="bAbout" placeholder="What does your team do and what is it like to work there?">${esc(form.bAbout)}</textarea>
      <div class="logo-pick">${LOGOS.map((l) => `<button class="fx ${form.bLogo === l ? 'on' : ''}" data-action="wLogo" data-l="${l}">${l}</button>`).join('')}</div>
      <div class="h2 mt16">Industry</div>
      ${fieldChips(form.bField, 'business')}
      <button class="btn fx" data-action="wStartBiz" data-needs="bName" ${form.bName.trim() ? '' : 'disabled'}>Create business profile →</button>
      <button class="btn ghost fx" data-action="wStep" data-step="pick">Back</button>
    </div>`;

  return `
    <div class="section" style="margin-top:0">Get started</div>
    <button class="card choice primary fx" data-action="wStep" data-step="seeker">
      <span class="emoji">🙋</span>
      <span class="grow"><div class="h2">I'm looking for work</div><div class="dim">Daily grind, streaks, and matches with businesses that want you.</div></span>
      <span class="arrow">→</span>
    </button>
    <button class="card choice fx" data-action="wStep" data-step="business">
      <span class="emoji">🏢</span>
      <span class="grow"><div class="h2">I'm hiring</div><div class="dim">Post roles, describe your culture, see candidates ranked by real fit.</div></span>
      <span class="arrow">→</span>
    </button>
    ${state.seeker ? `<button class="btn ghost fx" data-action="wContinue">Continue as ${esc(state.seeker.name)}</button>` : ''}
    <p class="dim small mt16">Built for every career: tech, healthcare, business, creative, and trades.</p>`;
}

export function render() {
  prefill();
  return `
  <div class="welcome" id="content">
    <div class="inner">
      <div>
        <div class="row between">${logo()}</div>
        <div class="hero-art">
          ${mascot('cheer', 150, 'bob')}
          <div class="faces">${[...CANDIDATES.slice(0, 7).map((c) => c.photo), PHOTO_CHOICES[2]].map((u, i) => `<span class="face f${i}">${avatar(u, '•', 54 - (i % 3) * 8)}</span>`).join('')}</div>
          <div class="hero-chip c1">🧩 LockFit 94%</div><div class="hero-chip c2">🔥 21-day streak</div><div class="hero-chip c3">⚡ Hired in 4 days</div>
        </div>
        <h1 class="hero-title">Stop applying.<br><span class="glow-lime">Start matching.</span></h1>
        <p class="hero-sub">LinkedIn turned into a feed. LockedIn is its afterlife: grow your career a few minutes a day, and get matched with businesses that actually want your skills and the way you work.</p>
        <div class="features">
          ${FEATURES.map(([i, t, d]) => `<div class="card"><div class="feature-ico">${i}</div><div class="h2 mt8">${t}</div><div class="dim mt4">${d}</div></div>`).join('')}
        </div>
      </div>
      <div class="panel">${panel()}</div>
    </div>
  </div>`;
}

export function mount() {
  document.getElementById(step === 'seeker' ? 'w-name' : step === 'business' ? 'w-bname' : '')?.focus();
}

export const changes = {
  wCity: (el) => (form[el.dataset.key] = el.value),
};

export const actions = {
  wStep: (el) => {
    step = el.dataset.step;
    commit();
    mount();
  },
  wField: (el) => {
    if (el.dataset.which === 'seeker') form.field = el.dataset.f;
    else form.bField = el.dataset.f;
    commit();
  },
  wLogo: (el) => {
    form.bLogo = el.dataset.l;
    commit();
  },
  wStartSeeker: () => {
    if (!form.name.trim()) return;
    step = 'pick';
    startSeeker(form.name.trim(), form.field, form.city);
  },
  wContinue: () => startSeeker(state.seeker.name, state.seeker.field),
  wStartBiz: () => {
    if (!form.bName.trim()) return;
    step = 'pick';
    startBusiness({
      name: form.bName.trim(),
      logo: form.bLogo,
      location: `${form.bCity}${form.bLoc.trim() ? ' · ' + form.bLoc.trim() : ''}`,
      city: form.bCity,
      km: state.myBiz?.km || 30,
      remote: state.myBiz?.remote ?? false,
      about: form.bAbout.trim() || 'No description yet.',
      field: form.bField,
      traits: state.myBiz?.traits ?? { ...DEFAULT_TRAITS },
      perk: 'Replies to every candidate',
    });
  },
};
