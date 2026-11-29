// Browse (seeker, under "Find a job"): every job in one tidy list, filtered by category and grouped by how well it fits you.
// LockedIn roles (fast-track hiring) come first, then real listings from around the web.
import { FIELDS, fieldOf } from '../data.js';
import { searchMarket } from '../jobs.js';
import { inferReq, matchRole } from '../match.js';
import { reachable } from '../places.js';
import { state, roles, getBiz, myApps, toggleSave, updateSeeker } from '../store.js';
import { esc, scoreBadge } from '../ui.js';

let cat = null; // selected category id, or 'all'
const cache = {}; // field -> { jobs, live, loading }

const TIERS = [
  { id: 'great', min: 75, label: 'Great fit', note: 'You already have what these need.' },
  { id: 'good', min: 50, label: 'Good fit', note: 'A skill or two to level up.' },
  { id: 'stretch', min: 0, label: 'Stretch', note: 'Worth a shot as your skills grow.' },
];

function load(field) {
  if (cache[field]) return;
  cache[field] = { jobs: [], live: false, loading: true };
  searchMarket(field, 1).then((res) => {
    // The offline sample feed mixes fields; keep each category to its own jobs.
    const jobs = res.live ? res.jobs : res.jobs.filter((j) => j.field === field);
    const seen = new Set();
    cache[field] = {
      jobs: jobs.filter((j) => !seen.has(j.title + j.company) && seen.add(j.title + j.company)).map((j) => ({ ...j, field: j.field || field })),
      live: res.live,
      loading: false,
    };
    if (state.tab === 'browse') updateSeeker({}); // re-render with the results
  });
}

const fieldsFor = (c) => (c === 'all' ? FIELDS.map((f) => f.id) : [c]);

function webJobs(p, c) {
  return fieldsFor(c)
    .flatMap((f) => cache[f]?.jobs || [])
    .map((job) => {
      const m = matchRole(p, inferReq(`${job.title} ${job.description}`), null);
      return { job, m };
    });
}

function lockedInRoles(p, c) {
  const applied = new Set(myApps().map((a) => a.roleId));
  return roles()
    .map((r) => ({ r, b: getBiz(r.businessId) }))
    .filter(({ b }) => b && (c === 'all' || b.field === c))
    .map(({ r, b }) => ({ r, b, m: matchRole(p, r.skills, b), reach: reachable(p, b), applied: applied.has(r.id) }))
    .sort((a, b) => b.m.score - a.m.score);
}

function roleRow({ r, b, m, reach, applied }) {
  return `
  <div class="jrow lockedin">
    <span class="logo-tile sm">${b.logo}</span>
    <div class="grow">
      <div class="jt">${esc(r.title)} <span class="spill lime">🔒 LockedIn</span></div>
      <div class="dim small">${esc(b.name)} · ${esc(reach.label)} · ${esc(r.pay || '')}</div>
      <div class="jtags">${m.strengths.slice(0, 3).map((s) => `<span class="tag lime">✓ ${esc(s)}</span>`).join('')}${m.gaps.slice(0, 2).map((g) => `<span class="tag warn">△ ${esc(g.skill)}</span>`).join('')}</div>
    </div>
    <div class="jside">${scoreBadge(m.score)}
      ${applied ? '<span class="dim small">In progress</span>' : `<button class="chip fx" data-action="mInterest" data-role="${esc(r.id)}">👋 Interested</button>`}</div>
  </div>`;
}

function jobRow({ job, m }) {
  const saved = state.saved.some((j) => j.id === job.id);
  const f = fieldOf(job.field);
  return `
  <div class="jrow">
    <span class="logo-tile sm">${f?.emoji || '💼'}</span>
    <div class="grow">
      <div class="jt">${esc(job.title)}</div>
      <div class="dim small">${esc(job.company)} · ${esc(job.location || 'Location not listed')}${job.pay ? ` · ${esc(job.pay)}` : ''}</div>
      <div class="jtags">${m.strengths.slice(0, 3).map((s) => `<span class="tag lime">✓ ${esc(s)}</span>`).join('')}${m.gaps.slice(0, 2).map((g) => `<span class="tag warn">△ ${esc(g.skill)}</span>`).join('')}</div>
    </div>
    <div class="jside">${scoreBadge(m.score)}
      <div class="row gap8">
        <button class="chip fx" data-action="bSave" data-id="${esc(job.id)}" title="${saved ? 'Remove from saved' : 'Save to your inbox'}">${saved ? '❤️' : '🤍'}</button>
        <a class="chip fx" href="${esc(job.url)}" target="_blank" rel="noopener">Open ↗</a>
      </div></div>
  </div>`;
}

export function render() {
  const p = state.seeker;
  if (!cat) cat = p.field;
  fieldsFor(cat).forEach(load);
  const loading = fieldsFor(cat).some((f) => cache[f]?.loading);
  const live = fieldsFor(cat).some((f) => cache[f]?.live);
  const web = webJobs(p, cat);
  const li = lockedInRoles(p, cat);
  const great = web.filter((x) => x.m.score >= 75).length;

  const chips = [{ id: 'all', name: 'All', emoji: '✨' }, ...FIELDS]
    .map((f) => `<button class="chip fx ${cat === f.id ? 'on' : ''}" data-action="bCat" data-cat="${f.id}">${f.emoji} ${esc(f.name)}${f.id === p.field ? ' · you' : ''}</button>`)
    .join('');

  const tiers = TIERS.map((t, i) => {
    const max = i === 0 ? 101 : TIERS[i - 1].min;
    const list = web.filter((x) => x.m.score >= t.min && x.m.score < max).sort((a, b) => b.m.score - a.m.score);
    if (!list.length) return '';
    return `<div class="tier-head"><span class="tier ${t.id}">${t.label}</span><span class="dim small">${list.length} job${list.length > 1 ? 's' : ''} · ${t.note}</span></div>
      <div class="card jlist">${list.map(jobRow).join('')}</div>`;
  }).join('');

  return `
    <div class="page-head"><div><h1 class="h1">Browse jobs</h1>
      <p class="dim">Every job sorted by how well it fits your verified skills. ${loading ? 'Loading…' : `${web.length + li.length} jobs · ${great} great fits`}</p></div></div>
    <div class="chips-row">${chips}</div>

    ${li.length ? `<div class="tier-head mt16"><span class="tier lockedin">On LockedIn</span><span class="dim small">Fast-track hiring: 3 short steps, and they reply to everyone</span></div>
      <div class="card jlist">${li.map(roleRow).join('')}</div>` : ''}

    ${loading && !web.length ? '<div class="card empty"><div class="spinner"></div><div class="dim">Finding jobs…</div></div>' : tiers}
    ${!loading && !web.length ? '<div class="card empty"><div class="dim">No listings in this category right now. Try another one.</div></div>' : ''}
    ${!loading && web.length && !live ? '<p class="dim small mt12">Showing sample listings (the live job feed couldn’t be reached).</p>' : ''}`;
}

export const actions = {
  bCat: (el) => {
    cat = el.dataset.cat;
    updateSeeker({});
  },
  bSave: (el) => {
    const job = Object.values(cache)
      .flatMap((c) => c.jobs)
      .find((j) => j.id === el.dataset.id);
    if (job) toggleSave(job);
  },
};
