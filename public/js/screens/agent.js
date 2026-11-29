// Job Agent (seeker, under "Find a job"): Lockie scans every job, estimates your real chance of getting each one,
// applies to LockedIn roles for you (with your OK), and writes ready-to-paste applications for jobs on other sites.
import { ai, aiBadge } from '../ai.js';
import { PATHS, currentStage } from '../career.js';
import { fieldOf } from '../data.js';
import { searchMarket } from '../jobs.js';
import { inferReq, matchRole } from '../match.js';
import { mascot } from '../mascot.js';
import { reachable } from '../places.js';
import { state, roles, getBiz, myApps, meCandidate, toggleSave, addGoal, updateSeeker, agentApply, agentLog, agentUpdate } from '../store.js';
import { esc, safeUrl, modal, toast, burst, stagePill } from '../ui.js';

let goal = '';
let running = false;
let step = 0;
let result = null; // { summary, picks: [item & { chance, why, tip }], badge }
let auto = false;
const pools = {}; // field -> Promise<jobs>

const QUICK = [
  ['🎯', 'Jobs I’d most likely get', 'Find the jobs I have the best real chance of getting right now.'],
  ['🌐', 'Remote only', 'Remote jobs I have a good chance of getting.'],
  ['🌱', 'Entry-level', 'Entry-level, junior or new-grad jobs that fit my skills.'],
  ['📍', 'Close to me', 'Jobs close to where I live that I could realistically get.'],
  ['💰', 'Best pay I can get', 'The best-paying jobs I still have a real shot at.'],
];
const STEPS = ['Scanning jobs on LockedIn and across the web', 'Checking them against your verified skills', 'Estimating your chance of getting each one', 'Picking your best shots'];

export function bind(key, value) {
  if (key === 'agentGoal') goal = value;
}

// ---------------------------------------------------------------- job pool + chance scoring

function pool(field) {
  if (!pools[field])
    pools[field] = Promise.all([searchMarket(field, 1), searchMarket(field, 2)]).then(([a, b]) => {
      const jobs = a.live ? [...a.jobs, ...(b.live ? b.jobs : [])] : a.jobs.filter((j) => j.field === field);
      const seen = new Set();
      return jobs.filter((j) => !seen.has(j.title + j.company) && seen.add(j.title + j.company));
    });
  return pools[field];
}

const SENIOR = /senior|\bsr\.?\b|\blead\b|principal|staff|manager|director|head of|architect/i;
const JUNIOR = /junior|\bjr\.?\b|entry|intern|apprentice|assistant|associate|graduate|new grad|trainee|co-?op/i;
const STOP = new Set('jobs that with have best real chance getting right want find show good could still near where live which their them about from into what like some more most only able'.split(' '));

/** Our own estimate of how likely you are to get a job (0-100), with a reason and a tip. */
function score(item, p, ask) {
  const text = `${item.title} ${item.desc}`.toLowerCase();
  const at = currentStage(PATHS[p.field], p.skills);
  const loc = (item.location || '').toLowerCase();
  const remote = /remote/.test(loc) || item.remote;
  let c = item.m.score * 0.7 + 20;
  if (SENIOR.test(item.title)) c -= at < 2 ? 25 : 5;
  if (JUNIOR.test(item.title)) c += 8;
  if (remote && p.remote) c += 5;
  const city = (p.city || 'Vancouver').split(',')[0].toLowerCase();
  if (loc.includes(city)) c += 6;
  else if (!remote && !item.lockedIn && loc && !/\bbc\b|british columbia/.test(loc)) c -= 8;
  if (item.lockedIn) c += item.reach?.ok ? 8 : -15;
  // What they asked for.
  const a = ask.toLowerCase();
  const words = a.split(/[^a-z+#.]+/).filter((w) => w.length > 3 && !STOP.has(w));
  c += Math.min(18, words.filter((w) => text.includes(w)).length * 6);
  if (/remote/.test(a) && !remote) c -= 20;
  if (/entry|junior|new.?grad|beginner/.test(a) && SENIOR.test(item.title)) c -= 15;
  if (/close|near|local/.test(a) && !loc.includes(city) && !item.lockedIn) c -= 10;
  const chance = Math.max(5, Math.min(95, Math.round(c)));
  const gap = item.m.gaps[0];
  const why = item.m.strengths.length
    ? `Your ${item.m.strengths.slice(0, 2).map((s) => s.replace(/ \(L\d\)/, '')).join(' and ')} line up with what they need${item.lockedIn ? ', and LockedIn employers reply to everyone' : ''}.`
    : `${SENIOR.test(item.title) ? 'A senior role, so it’s a stretch for now' : 'Close to your field'}${item.lockedIn ? ', and they reply to everyone' : ''}.`;
  const tip = gap ? `Get ${gap.skill} to level ${gap.need} with your daily grind before applying.` : `Lead with your ${item.m.strengths[0]?.replace(/ \(L\d\)/, '') || 'strongest'} experience in your first line.`;
  return { ...item, chance, why, tip, gap };
}

async function candidates(p, ask) {
  const applied = new Set(myApps().map((a) => a.roleId));
  const li = roles()
    .map((r) => ({ r, b: getBiz(r.businessId) }))
    .filter(({ b }) => b)
    .map(({ r, b }) => {
      const m = matchRole(p, r.skills, b);
      const reach = reachable(p, b);
      return { id: `role:${r.id}`, roleId: r.id, lockedIn: true, applied: applied.has(r.id), title: r.title, company: b.name, logo: b.logo, location: b.location || b.city || '', remote: !!b.remote, pay: r.pay || '', desc: r.blurb || '', field: b.field, m, reach };
    })
    // Only roles in your own career: a few shared soft skills shouldn't send a nurse's application to a dev job.
    .filter((x) => x.field === p.field);
  const web = (await pool(p.field)).map((j) => ({
    id: `job:${j.id}`,
    job: j,
    title: j.title,
    company: j.company,
    logo: fieldOf(j.field || p.field)?.emoji || '💼',
    location: j.location || '',
    pay: j.pay || '',
    desc: j.description || '',
    url: j.url,
    m: matchRole(p, inferReq(`${j.title} ${j.description}`), null),
  }));
  return [...li, ...web].map((x) => score(x, p, ask)).sort((a, b) => b.chance - a.chance);
}

// ---------------------------------------------------------------- running the agent

const rerender = () => updateSeeker({});

async function run() {
  const p = state.seeker;
  const ask = goal.trim() || QUICK[0][2];
  running = true;
  step = 0;
  result = null;
  rerender();
  const ticker = setInterval(() => {
    step = Math.min(STEPS.length - 1, step + 1);
    document.querySelectorAll('.ag-step').forEach((el, i) => el.classList.toggle('done', i <= step));
  }, 650);

  const all = await candidates(p, ask);
  const top = all.slice(0, 28);
  const me = meCandidate();
  const profile = {
    field: p.field,
    level: PATHS[p.field][currentStage(PATHS[p.field], p.skills)].title,
    skills: p.skills,
    city: p.city,
    travelKm: p.km,
    openToRemote: !!p.remote,
    headline: me.headline,
    summary: me.summary,
    experience: (me.experience || []).map((e) => e.title).slice(0, 4),
  };
  const [res] = await Promise.all([
    ai('jobAgent', {
      goal: ask,
      profile,
      candidates: top.map((x) => ({ id: x.id, title: x.title, company: x.company, location: x.location, pay: x.pay, onLockedIn: !!x.lockedIn, fit: x.m.score, chance: x.chance, why: x.why, tip: x.tip, snippet: x.desc.slice(0, 260) })),
    }),
    new Promise((r) => setTimeout(r, 2600)), // let the steps play out
  ]);
  clearInterval(ticker);

  const byId = new Map(top.map((x) => [x.id, x]));
  let picks = (res.picks || [])
    .filter((k) => byId.has(k.id))
    .map((k) => ({ ...byId.get(k.id), chance: Math.max(1, Math.min(99, Math.round(Number(k.chance) || byId.get(k.id).chance))), why: k.why || byId.get(k.id).why, tip: k.tip || byId.get(k.id).tip }));
  const seen = new Set();
  picks = picks.filter((k) => !seen.has(k.id) && seen.add(k.id));
  if (picks.length < 3) picks = top.slice(0, 6);
  result = { summary: res.summary, picks, badge: aiBadge(res), ask };
  running = false;
  rerender();

  if (auto) confirmAutoApply();
}

function confirmAutoApply() {
  const list = (result?.picks || []).filter((k) => k.lockedIn && !k.applied && !alreadyApplied(k.roleId) && k.chance >= 60);
  if (!list.length) return toast('🤖 No new high-chance LockedIn roles to auto-apply to');
  const el = modal(`
    <div class="row gap12">${mascot('happy', 56)}<div><div class="h2">Auto-apply to ${list.length} LockedIn role${list.length > 1 ? 's' : ''}?</div>
    <div class="dim">These are your high-chance matches. LockedIn employers reply to everyone.</div></div></div>
    <div class="mt16">${list.map((k) => `<div class="row between ag-confirm"><span><b>${esc(k.title)}</b> <span class="dim">· ${esc(k.company)}</span></span><span class="chance-pill ${band(k.chance).cls}">${k.chance}%</span></div>`).join('')}</div>
    <div class="modal-actions row gap8 mt16"><button class="btn ghost fx" data-close>Not now</button><button class="btn fx" data-go>🤖 Apply to all ${list.length}</button></div>`);
  el.querySelector('[data-go]').onclick = () => {
    const n = list.filter((k) => agentApply(k.roleId)).length;
    el.close();
    toast(`🤖 Applied to ${n} role${n === 1 ? '' : 's'} for you`);
  };
}

const alreadyApplied = (roleId) => state.apps.some((a) => a.roleId === roleId && a.candId === 'me');
const band = (c) => (c >= 70 ? { cls: 'high', label: 'High chance' } : c >= 45 ? { cls: 'mid', label: 'Medium chance' } : { cls: 'low', label: 'Long shot' });

// ---------------------------------------------------------------- application packet (jobs on other sites)

async function prepare(item) {
  const el = modal(`<div class="row gap16">${mascot('think', 64, 'bob')}<div><div class="h2">Writing your application…</div>
    <div class="dim">Tailoring it to ${esc(item.title)} at ${esc(item.company)} from your resume and verified skills.</div></div></div>`, 'wide');
  const me = meCandidate();
  const person = {
    name: me.name,
    headline: me.headline,
    summary: me.summary,
    education: me.education,
    experience: (me.experience || []).slice(0, 3),
    skills: Object.entries(me.skills).sort((a, b) => b[1] - a[1]).filter(([, v]) => v >= 1).slice(0, 5).map(([k]) => k),
  };
  const res = await ai('applyPacket', { job: { title: item.title, company: item.company, location: item.location, description: item.desc.slice(0, 1200) }, person });
  const logged = (state.agentLog || []).find((e) => e.jobId === item.id);
  const entry = logged || null;
  el.querySelector('.modal').innerHTML = `<button class="modal-x fx" data-close>✕</button>
    <div class="label glow-lime">✍️ Application for ${esc(item.title)} · ${esc(item.company)} ${aiBadge(res)}</div>
    <p class="dim small mt8">Edit anything you like. Other sites need you to press submit yourself, so Lockie copies this and opens the listing for you.</p>
    <label class="label mt16" style="display:block">Cover note</label>
    <textarea class="input" id="ag-note" rows="9">${esc(res.coverNote || '')}</textarea>
    <div class="grid2 mt12" style="gap:18px">
      <div><div class="label">Put these first on your resume</div><ul class="ticks">${(res.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('')}</ul></div>
      <div><div class="label">Be ready for</div><ul class="ticks">${(res.questions || []).map((q) => `<li>${esc(q)}</li>`).join('')}</ul></div>
    </div>
    <div class="modal-actions row gap8 mt16" style="flex-wrap:wrap">
      <button class="btn fx" data-copy>📋 Copy note &amp; open listing</button>
      <button class="btn ghost fx" data-done>✓ I applied</button>
    </div>`;
  const ensureLog = (status) => {
    const e = entry || (state.agentLog || []).find((x) => x.jobId === item.id);
    if (e) agentUpdate(e.id, { status });
    else agentLog({ kind: 'external', jobId: item.id, title: item.title, company: item.company, url: item.url, status });
  };
  ensureLog(entry?.status === 'applied' ? 'applied' : 'prepared');
  el.querySelector('[data-copy]').onclick = async () => {
    const text = el.querySelector('#ag-note').value;
    try {
      await navigator.clipboard.writeText(text);
      toast('📋 Cover note copied. Paste it into the application.');
    } catch {
      el.querySelector('#ag-note').select();
      toast('Select the note and copy it (Ctrl/Cmd+C)');
    }
    if (safeUrl(item.url) !== '#') window.open(safeUrl(item.url), '_blank', 'noopener');
  };
  el.querySelector('[data-done]').onclick = () => {
    ensureLog('applied');
    el.close();
    toast('✓ Marked as applied');
  };
}

// ---------------------------------------------------------------- view

function pickCard(k) {
  const b = band(k.chance);
  const applied = k.lockedIn && alreadyApplied(k.roleId);
  const log = (state.agentLog || []).find((e) => e.jobId === k.id);
  const saved = k.job && state.saved.some((j) => j.id === k.job.id);
  return `
  <div class="card ag-pick ${b.cls}">
    <div class="row gap12">
      <span class="logo-tile sm">${esc(k.logo)}</span>
      <div class="grow">
        <div class="jt">${esc(k.title)} ${k.lockedIn ? '<span class="spill lime">🔒 LockedIn</span>' : ''}</div>
        <div class="dim small">${esc(k.company)}${k.location ? ` · ${esc(k.location)}` : ''}${k.pay ? ` · ${esc(k.pay)}` : ''}</div>
      </div>
      <div class="chance ${b.cls}"><b>${k.chance}%</b><span>${b.label}</span></div>
    </div>
    <p class="ag-why">💡 ${esc(k.why)}</p>
    <p class="ag-tip">📈 ${esc(k.tip)}</p>
    <div class="row gap8 mt12" style="flex-wrap:wrap">
      ${
        k.lockedIn
          ? applied
            ? '<span class="chip done">✓ Applied · track it in Perfect Matches</span>'
            : `<button class="btn fx sm" data-action="agApply" data-role="${esc(k.roleId)}">🤖 Apply for me</button>`
          : `<button class="btn fx sm" data-action="agPrep" data-id="${esc(k.id)}">✍️ ${log ? (log.status === 'applied' ? 'Applied · reopen' : 'Reopen application') : 'Prepare application'}</button>
             <button class="chip fx" data-action="agSave" data-id="${esc(k.id)}">${saved ? '❤️ Saved' : '🤍 Save'}</button>
             ${k.url ? `<a class="chip fx" href="${esc(safeUrl(k.url))}" target="_blank" rel="noopener">Open ↗</a>` : ''}`
      }
      ${k.gap ? `<button class="chip fx" data-action="agGoal" data-goal="${esc(`Get ${k.gap.skill} to level ${k.gap.need}`)}">+ Make “${esc(k.gap.skill)} L${k.gap.need}” a goal</button>` : ''}
    </div>
  </div>`;
}

function tracker() {
  const log = state.agentLog || [];
  if (!log.length) return '';
  const row = (e) => {
    const app = e.kind === 'lockedin' && myApps().find((a) => a.roleId === e.roleId);
    return `<div class="jrow">
      <span class="logo-tile sm">${e.kind === 'lockedin' ? '🔒' : '🌐'}</span>
      <div class="grow"><div class="jt">${esc(e.title)}</div><div class="dim small">${esc(e.company)} · ${e.kind === 'lockedin' ? 'applied on LockedIn by Lockie' : e.status === 'applied' ? 'you applied on their site' : 'application ready, not sent yet'}</div></div>
      <div class="jside">${app ? stagePill(app.stage) : e.status === 'applied' ? '<span class="chip done">✓ Applied</span>' : `<button class="chip fx" data-action="agMark" data-id="${esc(e.id)}">Mark applied</button>`}</div>
    </div>`;
  };
  return `<div class="tier-head mt16"><span class="tier lockedin">Your applications</span><span class="dim small">${log.length} handled by Lockie</span></div>
    <div class="card jlist">${log.map(row).join('')}</div>`;
}

export function render() {
  const p = state.seeker;
  const f = fieldOf(p.field);
  const hero = `
  <div class="card dream ag-hero">
    <div class="row gap16 wrapx">${mascot(running ? 'think' : 'wink', 76, running ? 'bob' : '')}
      <div class="grow"><div class="label glow-lime">🤖 Lockie · your job agent</div>
        <div class="h2 mt4">Tell me what you want. I’ll find your best shots and apply for you.</div>
        <div class="dim small mt4">I check every ${esc(f.name)} job against your verified skills, location and level, then estimate your real chance of getting it.</div></div></div>
    <textarea class="input mt12" id="ag-goal" data-bind="agentGoal" rows="2" placeholder="e.g. Remote frontend jobs I could realistically get this month">${esc(goal)}</textarea>
    <div class="chips-row">${QUICK.map(([e, label, text]) => `<button class="chip fx" data-action="agQuick" data-text="${esc(text)}">${e} ${esc(label)}</button>`).join('')}</div>
    <label class="ag-auto mt12"><input type="checkbox" data-change="agAuto" ${auto ? 'checked' : ''}> <span><b>Auto-apply</b> to high-chance LockedIn roles <span class="dim">(you confirm the list first)</span></span></label>
    <button class="btn fx mt12" data-action="agRun" ${running ? 'disabled' : ''}>${running ? 'Lockie is working…' : '🤖 Find my best shots'}</button>
  </div>`;

  const working = running
    ? `<div class="card ag-steps">${STEPS.map((s, i) => `<div class="ag-step ${i <= step ? 'done' : ''}"><span class="dot"></span>${esc(s)}</div>`).join('')}</div>`
    : '';

  const results = result
    ? `<div class="tier-head mt16"><span class="tier great">Your best shots</span><span class="dim small">${result.badge}</span></div>
       <p class="ag-summary">${esc(result.summary || '')}</p>
       ${result.picks.some((k) => k.lockedIn && !alreadyApplied(k.roleId) && k.chance >= 60) ? '<button class="chip fx mb8" data-action="agAutoNow">🤖 Apply to all high-chance LockedIn roles</button>' : ''}
       ${result.picks.map(pickCard).join('')}`
    : '';

  return `
    <div class="page-head"><div><h1 class="h1">Job Agent</h1>
      <p class="dim">Your AI job hunter. It finds the jobs you’re most likely to get and does the applying.</p></div></div>
    ${hero}${working}${results}${tracker()}`;
}

// ---------------------------------------------------------------- actions

const findPick = (id) => result?.picks.find((k) => k.id === id);

export const actions = {
  agRun: () => !running && run(),
  agQuick: (el) => {
    if (running) return;
    goal = el.dataset.text;
    run();
  },
  agApply: (el) => {
    if (agentApply(el.dataset.role)) burst(el);
  },
  agAutoNow: () => confirmAutoApply(),
  agPrep: (el) => {
    const k = findPick(el.dataset.id);
    if (k) prepare(k);
  },
  agSave: (el) => {
    const k = findPick(el.dataset.id);
    if (k?.job) toggleSave(k.job);
  },
  agGoal: (el) => addGoal('month', el.dataset.goal),
  agMark: (el) => agentUpdate(el.dataset.id, { status: 'applied' }),
};

export const changes = {
  agAuto: (el) => {
    auto = el.checked;
    toast(auto ? '🤖 Auto-apply on. I’ll show you the list before sending.' : 'Auto-apply off');
  },
};
