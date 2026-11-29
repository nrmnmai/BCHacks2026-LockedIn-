// Browse (seeker, under "Find a job"): every job in your career, split into specialties (Frontend, Game dev, Nursing…)
// and grouped by how well it fits you.
// LockedIn roles (fast-track hiring) come first, then real listings from around the web.
import { FIELDS, fieldOf } from '../data.js';
import { searchMarket } from '../jobs.js';
import { inferReq, matchRole } from '../match.js';
import { reachable } from '../places.js';
import { state, roles, getBiz, myApps, toggleSave, updateSeeker } from '../store.js';
import { esc, safeUrl, scoreBadge } from '../ui.js';

let field = null; // which career's jobs to show (defaults to the seeker's own)
let sub = 'all'; // sub-specialty chip within that career
const cache = {}; // field -> { jobs, live, loading }

// Sub-specialties per career, matched against a job's title (and description as a fallback). First match wins.
const SUBCATS = {
  tech: [
    ['frontend', '🖥️', 'Frontend', /front[- ]?end|react|angular|vue|web developer|javascript|ui engineer/],
    ['backend', '🗄️', 'Backend', /back[- ]?end|\bapi\b|server|python|java\b|node|golang|\.net/],
    ['fullstack', '🧱', 'Full-stack', /full[- ]?stack/],
    ['mobile', '📱', 'Mobile', /\bios\b|android|mobile|flutter|swift|kotlin|react native/],
    ['gamedev', '🎮', 'Game dev', /\bgame|unity|unreal|gameplay/],
    ['data', '📊', 'Data & AI', /data|analyst|machine learning|\bml\b|\bai\b|scientist|analytics/],
    ['cloud', '☁️', 'DevOps & Cloud', /devops|cloud|\bsre\b|infrastructure|aws|azure|kubernetes|platform engineer/],
    ['qa', '🧪', 'QA & Testing', /\bqa\b|test|quality/],
    ['security', '🛡️', 'Security', /security|cyber/],
    ['it', '🛠️', 'IT & Support', /it support|help ?desk|support specialist|desktop support|network|sysadmin|system administrator|technician/],
  ],
  health: [
    ['nursing', '🩺', 'Nursing', /nurse|\brn\b|\blpn\b|nursing/],
    ['care', '🤝', 'Care aides', /care aide|caregiver|personal support|\bpsw\b|health care assistant|support worker/],
    ['allied', '🦴', 'Therapy & rehab', /physio|therap|rehab|occupational|respiratory|kinesiolog/],
    ['pharmacy', '💊', 'Pharmacy & lab', /pharmac|lab tech|laboratory|radiolog|sonograph|imaging/],
    ['mental', '🧠', 'Mental health', /mental|counsel|social work|psych/],
    ['dental', '🦷', 'Dental', /dental|hygienist/],
    ['admin', '📋', 'Clinic admin', /medical office|receptionist|unit clerk|admin|scheduler/],
  ],
  business: [
    ['sales', '🤝', 'Sales', /sales|account executive|business development|\bsdr\b|\bbdr\b|account manager/],
    ['marketing', '📣', 'Marketing', /marketing|brand|\bseo\b|growth|campaign/],
    ['customer', '💬', 'Customer success', /customer|client|support/],
    ['ops', '🗂️', 'Ops & projects', /project|operations|coordinator|program manager|product manager|logistics/],
    ['finance', '💵', 'Finance', /financ|accountant|accounting|bookkeep|payroll|controller/],
    ['hr', '🧑‍💼', 'HR & recruiting', /\bhr\b|human resources|recruit|talent|people partner/],
    ['retail', '🛍️', 'Retail & stores', /store|retail|shop|merchandis/],
  ],
  creative: [
    ['graphic', '🎨', 'Graphic design', /graphic|visual design|brand designer|illustrat/],
    ['uiux', '🖱️', 'UI/UX', /\bux\b|\bui\b|product designer|user experience|interaction/],
    ['video', '🎬', 'Video & motion', /video|motion|animat|film/],
    ['writing', '✍️', 'Writing & content', /writer|copy|content|editor/],
    ['social', '📲', 'Social media', /social media|creator|community manager|influencer/],
    ['photo', '📷', 'Photography', /photograph/],
  ],
  trades: [
    ['electrical', '⚡', 'Electrical', /electric/],
    ['plumbing', '🚰', 'Plumbing & gas', /plumb|pipefitter|gasfitter/],
    ['carpentry', '🪚', 'Carpentry & build', /carpent|construction|framer|labou?rer|drywall|builder/],
    ['hvac', '🌡️', 'HVAC', /hvac|refrigeration|heating/],
    ['auto', '🚗', 'Automotive', /automotive|mechanic|\bauto\b|vehicle/],
    ['welding', '🔥', 'Welding & fab', /weld|fabricat|machinist/],
    ['food', '🍳', 'Food & hospitality', /cook|chef|kitchen|server|barista|hospitality|food/],
  ],
};

/** Which sub-specialty a job belongs to (title first, then description), or 'other'. */
function subOf(f, title = '', desc = '') {
  const list = SUBCATS[f] || [];
  const t = title.toLowerCase();
  const hit = list.find(([, , , re]) => re.test(t)) || list.find(([, , , re]) => re.test(desc.toLowerCase()));
  return hit ? hit[0] : 'other';
}

const TIERS = [
  { id: 'great', min: 75, label: 'Great fit', note: 'You already have what these need.' },
  { id: 'good', min: 50, label: 'Good fit', note: 'A skill or two to level up.' },
  { id: 'stretch', min: 0, label: 'Stretch', note: 'Worth a shot as your skills grow.' },
];

function load(f) {
  if (cache[f]) return;
  cache[f] = { jobs: [], live: false, loading: true };
  // Two pages of live listings give the sub-categories more variety.
  Promise.all([searchMarket(f, 1), searchMarket(f, 2)]).then(([a, b]) => {
    const live = a.live;
    // The offline sample feed mixes fields; keep each career to its own jobs.
    const jobs = live ? [...a.jobs, ...(b.live ? b.jobs : [])] : a.jobs.filter((j) => j.field === f);
    const seen = new Set();
    cache[f] = {
      jobs: jobs
        .filter((j) => !seen.has(j.title + j.company) && seen.add(j.title + j.company))
        .map((j) => ({ ...j, field: f, sub: subOf(f, j.title, j.description) })),
      live,
      loading: false,
    };
    if (state.tab === 'browse') updateSeeker({}); // re-render with the results
  });
}

function webJobs(p) {
  return (cache[field]?.jobs || [])
    .filter((job) => sub === 'all' || job.sub === sub)
    .map((job) => ({ job, m: matchRole(p, inferReq(`${job.title} ${job.description}`), null) }));
}

function lockedInRoles(p) {
  const applied = new Set(myApps().map((a) => a.roleId));
  return roles()
    .map((r) => ({ r, b: getBiz(r.businessId) }))
    .filter(({ r, b }) => b && b.field === field && (sub === 'all' || subOf(field, r.title, r.blurb || '') === sub))
    .map(({ r, b }) => ({ r, b, m: matchRole(p, r.skills, b), reach: reachable(p, b), applied: applied.has(r.id) }))
    .sort((a, b) => b.m.score - a.m.score);
}

function roleRow({ r, b, m, reach, applied }) {
  return `
  <div class="jrow lockedin">
    <span class="logo-tile sm">${esc(b.logo)}</span>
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
        <a class="chip fx" href="${esc(safeUrl(job.url))}" target="_blank" rel="noopener">Open ↗</a>
      </div></div>
  </div>`;
}

export function render() {
  const p = state.seeker;
  if (!field) field = p.field;
  load(field);
  const loading = !!cache[field]?.loading;
  const live = !!cache[field]?.live;
  const all = cache[field]?.jobs || [];
  const web = webJobs(p);
  const li = lockedInRoles(p);
  const great = web.filter((x) => x.m.score >= 75).length;
  const f = fieldOf(field);

  // Chips: the sub-specialties of this career that actually have jobs right now.
  const counts = {};
  all.forEach((j) => (counts[j.sub] = (counts[j.sub] || 0) + 1));
  const subs = [...(SUBCATS[field] || []).filter(([id]) => counts[id]), ...(counts.other ? [['other', '✨', 'Other']] : [])];
  if (sub !== 'all' && !subs.some(([id]) => id === sub) && !loading) sub = 'all';
  const chips = [['all', f.emoji, `All ${f.name}`], ...subs]
    .map(([id, emoji, name]) => `<button class="chip fx ${sub === id ? 'on' : ''}" data-action="bSub" data-sub="${id}">${emoji} ${esc(name)}${id === 'all' ? '' : ` <span class="cnt">${counts[id]}</span>`}</button>`)
    .join('');
  const fieldPick = `<label class="field-pick">Career
    <select data-change="bField">${FIELDS.map((x) => `<option value="${x.id}" ${x.id === field ? 'selected' : ''}>${x.emoji} ${esc(x.name)}${x.id === p.field ? ' (yours)' : ''}</option>`).join('')}</select></label>`;

  const tiers = TIERS.map((t, i) => {
    const max = i === 0 ? 101 : TIERS[i - 1].min;
    const list = web.filter((x) => x.m.score >= t.min && x.m.score < max).sort((a, b) => b.m.score - a.m.score);
    if (!list.length) return '';
    return `<div class="tier-head"><span class="tier ${t.id}">${t.label}</span><span class="dim small">${list.length} job${list.length > 1 ? 's' : ''} · ${t.note}</span></div>
      <div class="card jlist">${list.map(jobRow).join('')}</div>`;
  }).join('');

  return `
    <div class="page-head"><div><h1 class="h1">Browse ${esc(f.name)} jobs</h1>
      <p class="dim">Sorted by how well each job fits your verified skills. ${loading ? 'Loading…' : `${web.length + li.length} jobs · ${great} great fits`}</p></div>${fieldPick}</div>
    <div class="chips-row">${loading && !all.length ? `<span class="dim small">Sorting jobs into ${esc(f.name)} specialties…</span>` : chips}</div>

    ${li.length ? `<div class="tier-head mt16"><span class="tier lockedin">On LockedIn</span><span class="dim small">Fast-track hiring: 3 short steps, and they reply to everyone</span></div>
      <div class="card jlist">${li.map(roleRow).join('')}</div>` : ''}

    ${loading && !web.length ? '<div class="card empty"><div class="spinner"></div><div class="dim">Finding jobs…</div></div>' : tiers}
    ${!loading && !web.length ? '<div class="card empty"><div class="dim">No listings here right now. Try another specialty or career.</div></div>' : ''}
    ${!loading && web.length && !live ? '<p class="dim small mt12">Showing sample listings (the live job feed couldn’t be reached).</p>' : ''}`;
}

export const actions = {
  bSub: (el) => {
    sub = el.dataset.sub;
    updateSeeker({});
  },
  bSave: (el) => {
    const job = Object.values(cache)
      .flatMap((c) => c.jobs)
      .find((j) => j.id === el.dataset.id);
    if (job) toggleSave(job);
  },
};

export const changes = {
  bField: (el) => {
    field = el.value;
    sub = 'all';
    updateSeeker({});
  },
};
