// All app state lives here, in one plain object, saved to localStorage.
// Screens read `state`, call the action functions below, and the app re-renders on commit().
//
// The hiring pipeline is a list of applications (state.apps), one per (role, candidate). Each moves through:
//
//   interested ─▶ offered ─▶ matched ─▶ tested ─▶ interviewed ─▶ final ─▶ hired
//   (seeker      (employer   (accepted  (step 1:   (step 2: AI     (step 3:  (on the
//    said hi)     sent a      within     AI-written video          one live  employer's
//                 LockedIn    3 days)    test)      interview)     call)     Team tab)
//                 offer)
//
//   Side exits: declined / expired (offer not accepted in 3 days), passed (not chosen), superseded (a real offer
//   replaced a seeker's "interested"). Every exit sends the candidate a message: nobody gets ghosted.
//
// Demo candidates and businesses move along on their own in tick(), driven by a clock that "Skip ahead 1 day"
// can fast-forward (state.clockOffset), so the whole 3-day flow can be shown in a couple of minutes.
import { baseSkills, BUSINESSES, LEVEL_XP, ROLES, TRAITS } from './data.js';
import { PATHS, seedGoals } from './career.js';
import { matchRole } from './match.js';
import { CANDIDATES, DEMO_BUSINESSES, PHOTO_CHOICES, candidateById, starterTeam } from './people.js';
import { play } from './sfx.js';
import { computeStreak, seedHistory, todayNum } from './streak.js';
import { dailyTasks } from './tasks.js';
import { toast } from './ui.js';

const KEY = 'lockedin-html-v2';
export const DAY = 86400000;
export const ACCEPT_DAYS = 3;

const fresh = () => ({
  mode: 'welcome', // 'welcome' | 'seeker' | 'business'
  tab: 'today',
  bizTab: 'search',
  seeker: null,
  myBiz: null,
  searches: [], // employer Soul Searches (each becomes a role)
  apps: [], // hiring pipeline: one record per (role, candidate)
  inbox: [],
  saved: [],
  clockOffset: 0, // demo "skip a day" for the hiring clock
  celebrate: null, // { appId, kind } -> app.js shows the LockFit animation once
});

function load() {
  try {
    return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return fresh();
  }
}

export const state = load();

const listeners = new Set();
export const subscribe = (fn) => listeners.add(fn);

/** Write state to localStorage. Never throws: if storage is full or blocked (private mode), the app keeps working in memory. */
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage full/blocked: keep going in memory
  }
}

/** Save and re-render. Call after every change to `state`. */
export function commit() {
  persist();
  listeners.forEach((fn) => fn());
}

const nid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

/** The hiring clock (can be fast-forwarded for demos). */
export const now = () => Date.now() + (state.clockOffset || 0);

// ---------------------------------------------------------------- lookups

export const businesses = () => (state.myBiz ? [...DEMO_BUSINESSES, state.myBiz] : DEMO_BUSINESSES);
export const getBiz = (id) => businesses().find((b) => b.id === id);
export const searchRole = (s) => ({ id: s.id, businessId: state.myBiz?.id || 'mine', title: s.profile.title, pay: s.pay || 'Pay set at offer', blurb: s.profile.summary, skills: s.profile.skills, search: true });
export const roles = () => [...ROLES, ...state.searches.map(searchRole)];
export const getRole = (id) => roles().find((r) => r.id === id);
export const level = () => Math.floor((state.seeker?.xp || 0) / LEVEL_XP) + 1;
export const streak = () => (state.seeker ? computeStreak(state.seeker.activeDays, state.seeker.frozenDays, todayNum()) : null);
export const DEFAULT_TRAITS = Object.fromEntries(TRAITS.map((t) => [t, 3]));

/** The person using the app, shaped like any other candidate. */
export function meCandidate() {
  const p = state.seeker;
  if (!p) return null;
  return {
    id: 'me',
    name: p.name,
    headline: p.resume.headline || `Aspiring ${PATHS[p.field][Math.min(1, PATHS[p.field].length - 1)].title}`,
    field: p.field,
    skills: p.skills,
    traits: p.traits,
    photo: p.photo,
    city: p.city,
    km: p.km,
    remote: p.remote,
    education: p.resume.education,
    experience: p.resume.experience.map((e) => ({ ...e, bullets: (e.bullets || []).filter((b) => b.trim()) })),
    summary: p.resume.summary,
    isMe: true,
  };
}
export const allCandidates = () => (state.seeker ? [meCandidate(), ...CANDIDATES] : CANDIDATES);
export const candById = (id) => (id === 'me' ? meCandidate() : candidateById(id));

export const appsFor = (roleId) => state.apps.filter((a) => a.roleId === roleId);
export const myApps = () => state.apps.filter((a) => a.candId === 'me');
/** Ranking score: written test 35% + AI interview 35% + LockFit fit 30% (null until both steps are done). */
export const totalScore = (a) => (a.test && a.interview ? Math.round(a.test.score * 0.35 + a.interview.score * 0.35 + a.fit * 0.3) : null);

// ---------------------------------------------------------------- navigation

/** Switch the seeker's tab (re-renders). */
export function setTab(tab) {
  if (state.mode === 'business') state.bizTab = tab;
  else state.tab = tab;
  commit();
}

export function leave() {
  state.mode = 'welcome';
  commit();
}

/** Wipe all saved data and start over (Profile → Reset demo data). */
export function resetDemo() {
  localStorage.removeItem(KEY);
  Object.assign(state, fresh());
  commit();
}

/** Add a message to the seeker's Inbox (newest first). */
function message(m) {
  state.inbox.unshift({ id: nid('msg'), at: now(), ...m });
}

// ---------------------------------------------------------------- onboarding

/** Create the job-seeker profile: starter skills, a seeded streak history, goals and today's tasks. */
export function startSeeker(name, field, city = 'Vancouver') {
  const prev = state.seeker;
  if (prev && prev.field === field) {
    prev.name = name;
    prev.city = city;
  } else {
    state.seeker = {
      name,
      field,
      skills: baseSkills(field),
      traits: { Collaboration: 3, Independence: 3, Pace: 3, Structure: 3 },
      xp: 0,
      doneToday: [],
      plan: null,
      ...seedHistory(todayNum()),
      target: PATHS[field].length - 1,
      checks: [],
      goals: seedGoals(field),
      photo: PHOTO_CHOICES[Math.abs(hash(name)) % PHOTO_CHOICES.length],
      city,
      km: 25,
      remote: true,
      resume: { headline: '', summary: '', education: '', experience: [] },
      dreamJob: null,
      review: null,
    };
    // Clean slate for this person's hiring history, then a first offer so the flow can be tried right away.
    state.apps = state.apps.filter((a) => a.candId !== 'me');
    const biz = BUSINESSES.find((b) => b.field === field) || BUSINESSES[0];
    const role = ROLES.find((r) => r.businessId === biz.id);
    if (role) sendOffer(biz.id, role.id, 'me', { quiet: true });
  }
  state.mode = 'seeker';
  state.tab = 'today';
  commit();
}

/** Create the employer's business profile and switch to the employer side. */
export function startBusiness(b) {
  state.myBiz = { ...state.myBiz, ...b, id: 'mine', verified: false, team: state.myBiz?.team || starterTeam() };
  state.mode = 'business';
  state.bizTab = 'search';
  commit();
}

export function updateSeeker(fields) {
  Object.assign(state.seeker, fields);
  commit();
}

export function updateBiz(fields) {
  Object.assign(state.myBiz, fields);
  commit();
}

// ---------------------------------------------------------------- daily grind + streak

/** Once per day: lock in today's checklist and spend a streak freeze if yesterday was missed. No re-render. */
export function ensurePlan() {
  const p = state.seeker;
  const day = todayNum();
  if (!p || p.plan?.day === day) return;
  const covered = new Set([...p.activeDays, ...p.frozenDays]);
  if (!covered.has(day - 1) && covered.has(day - 2) && p.freezes > 0) {
    p.frozenDays.push(day - 1);
    p.freezes--;
  }
  p.plan = { day, tasks: dailyTasks(p.field, p.skills, day) };
  p.doneToday = [];
  persist();
}

export function solve(taskId) {
  const p = state.seeker;
  const task = p?.plan?.tasks.find((t) => t.id === taskId);
  if (!task || p.doneToday.includes(taskId)) return;
  const day = todayNum();
  const before = computeStreak(p.activeDays, p.frozenDays, day);
  if (!p.activeDays.includes(day)) p.activeDays.push(day);
  const after = computeStreak(p.activeDays, p.frozenDays, day);
  const oldLevel = level();
  p.xp += task.xp;
  p.doneToday.push(taskId);
  const gain = Math.min(5, p.skills[task.skill] + 0.5) - p.skills[task.skill];
  p.skills[task.skill] += gain;
  p.gains = { ...(p.gains || {}), [taskId]: gain }; // remembered so unticking gives back exactly this
  p.xpByDay[day] = (p.xpByDay[day] || 0) + task.xp;
  const earnedFreeze = after.current > before.current && after.current % 7 === 0 && p.freezes < 3 && p.freezeDay !== day;
  if (earnedFreeze) p.freezeDay = day;
  if (earnedFreeze) p.freezes++;
  const newLevel = level();
  play(newLevel > oldLevel ? 'level' : after.current > before.current ? 'streak' : 'check');
  if (newLevel > oldLevel) toast(`⭐ Level up! You're level ${newLevel}`);
  else if (after.current > before.current) toast(`🔥 Streak extended to ${after.current} days${earnedFreeze ? ' · +1 ❄️ freeze' : ''}`);
  else toast(`+${task.xp} XP · ${task.skill} up`);
  commit();
}

/** Untick a task: gives back the XP and skill bump, and un-counts today if it was the only task done. */
export function unsolve(taskId) {
  const p = state.seeker;
  const task = p?.plan?.tasks.find((t) => t.id === taskId);
  if (!task || !p.doneToday.includes(taskId)) return;
  const day = todayNum();
  p.doneToday = p.doneToday.filter((x) => x !== taskId);
  p.xp = Math.max(0, p.xp - task.xp);
  p.skills[task.skill] = Math.max(0, p.skills[task.skill] - (p.gains?.[taskId] ?? 0.5));
  p.xpByDay[day] = Math.max(0, (p.xpByDay[day] || 0) - task.xp);
  if (!p.doneToday.length) p.activeDays = p.activeDays.filter((d) => d !== day);
  play('uncheck');
  toast(`Unticked · −${task.xp} XP`);
  commit();
}

/** Save without re-rendering (used while typing in the resume, so the cursor doesn't jump). */
export function saveQuiet() {
  persist();
}

export function setSeekerTrait(trait, v) {
  state.seeker.traits[trait] = v;
  commit();
}

// ---------------------------------------------------------------- resume + career

export function setResume(fields) {
  Object.assign(state.seeker.resume, fields);
  commit();
}

export function addExperience(exp) {
  state.seeker.resume.experience.push({ id: nid('x'), ...exp });
  play('pop');
  commit();
}

/** Fill the resume from an imported one (AI or built-in parser output). */
export function importResume(r) {
  const p = state.seeker;
  if (r.name) p.name = r.name;
  p.resume = {
    headline: r.headline || p.resume.headline,
    summary: r.summary || p.resume.summary,
    education: r.education || p.resume.education,
    experience: (r.experience || []).length
      ? r.experience.map((e) => ({ id: nid('x'), title: e.title || '', company: e.company || '', years: e.years || '', bullets: (e.bullets || []).filter(Boolean) }))
      : p.resume.experience,
  };
  play('level');
  toast('📄 Resume filled in. Give it a quick check!');
  commit();
}

// ---------------------------------------------------------------- job agent (Find a job → Agent)

/** Record something the job agent did (applied on LockedIn, or prepared an outside application). */
export function agentLog(entry) {
  state.agentLog = [{ id: nid('ag'), at: now(), ...entry }, ...(state.agentLog || [])].slice(0, 60);
  commit();
}

export function agentUpdate(id, fields) {
  const e = (state.agentLog || []).find((x) => x.id === id);
  if (e) Object.assign(e, fields);
  commit();
}

/** The agent applies to a LockedIn role for you: same as tapping "I'm interested", plus a note in the inbox. */
export function agentApply(roleId) {
  if (state.apps.some((a) => a.roleId === roleId && a.candId === 'me')) return false;
  const role = getRole(roleId);
  const biz = getBiz(role.businessId);
  expressInterest(roleId);
  message({ kind: 'agent', from: 'Lockie, your job agent', logo: '🤖', roleTitle: `${role.title} · ${biz.name}`, text: `I applied to ${role.title} at ${biz.name} for you. They reply to everyone on LockedIn, so you’ll hear back here.` });
  agentLog({ kind: 'lockedin', roleId, title: role.title, company: biz.name, status: 'applied' });
  return true;
}

export function removeExperience(id) {
  state.seeker.resume.experience = state.seeker.resume.experience.filter((e) => e.id !== id);
  commit();
}

export function setTarget(i) {
  state.seeker.target = i;
  play('pop');
  toast(`🎯 Long-term goal set: ${PATHS[state.seeker.field][i].title}`);
  commit();
}

export function toggleCheck(id) {
  const c = state.seeker.checks;
  const had = c.includes(id);
  state.seeker.checks = had ? c.filter((x) => x !== id) : [...c, id];
  play(had ? 'uncheck' : 'check');
  if (!had) toast('🏁 Milestone complete');
  commit();
}

export function addGoal(horizon, text) {
  state.seeker.goals.push({ id: nid('g'), horizon, text, done: false });
  play('pop');
  toast('🎯 Goal added');
  commit();
}

export function toggleGoal(id) {
  const g = state.seeker.goals.find((x) => x.id === id);
  if (!g) return;
  g.done = !g.done;
  play(g.done ? 'check' : 'uncheck');
  if (g.done) toast('🎯 Goal achieved');
  commit();
}

export function removeGoal(id) {
  state.seeker.goals = state.seeker.goals.filter((x) => x.id !== id);
  commit();
}

// ---------------------------------------------------------------- saved jobs (Doomscroll)

/** Save or unsave a job listing (shown in the Inbox). Returns true if it's now saved. */
export function toggleSave(job) {
  const has = state.saved.some((j) => j.id === job.id);
  state.saved = has ? state.saved.filter((j) => j.id !== job.id) : [job, ...state.saved];
  play(has ? 'uncheck' : 'pop');
  toast(has ? 'Removed from saved' : '❤️ Saved to your inbox');
  commit();
  return !has;
}

// ================================================================ HIRING PIPELINE
// stages: interested → offered → matched → tested → interviewed → final → hired
//         (or declined / expired / passed)

/** Simulated timings for demo candidates: some respond within seconds (live demo), others over the 3 days. */
function simPlan(index, cand, role) {
  const fast = index < 3;
  const t = now();
  const accept = t + (fast ? rand(5000, 18000) : rand(0.3, 2.6) * DAY);
  const test = accept + (fast ? rand(6000, 16000) : rand(0.1, 0.5) * DAY);
  const interview = test + (fast ? rand(6000, 16000) : rand(0.1, 0.4) * DAY);
  const ratio = matchRole(cand, role.skills, null).skillScore / 100;
  return {
    willAccept: index < 2 || Math.random() < 0.85, // the top picks always say yes, so live demos are predictable
    accept,
    test,
    interview,
    testScore: clamp(ratio * 82 + rand(0, 18)),
    interviewScore: clamp(((cand.skills.Communication || 2) / 5) * 78 + rand(5, 22)),
    finalScore: clamp(rand(62, 96)),
  };
}

/** Business sends a LockedIn offer to a candidate (the first step of the 3-step process). */
export function sendOffer(bizId, roleId, candId, { quiet = false, index = 0 } = {}) {
  if (state.apps.some((a) => a.roleId === roleId && a.candId === candId && !['declined', 'expired'].includes(a.stage))) {
    const a = state.apps.find((x) => x.roleId === roleId && x.candId === candId);
    if (a && a.stage === 'interested') a.stage = 'offered';
    else return;
  }
  const biz = getBiz(bizId);
  const role = getRole(roleId);
  const cand = candById(candId);
  if (!biz || !role || !cand) return;
  const existing = state.apps.find((a) => a.roleId === roleId && a.candId === candId && a.stage === 'offered');
  const app = existing || { id: nid('app'), bizId, roleId, roleTitle: role.title, candId };
  Object.assign(app, {
    stage: 'offered',
    offeredAt: now(),
    acceptBy: now() + ACCEPT_DAYS * DAY,
    fit: matchRole(cand, role.skills, biz).score,
    test: null,
    interview: null,
    final: null,
    simulatedEmployer: bizId !== 'mine',
    sim: candId === 'me' ? null : simPlan(index, cand, role),
  });
  if (!existing) state.apps.push(app);
  if (candId === 'me') {
    message({
      from: biz.name,
      logo: biz.logo,
      photo: biz.manager?.photo,
      roleTitle: role.title,
      kind: 'offer',
      text: `${biz.manager?.name || biz.name} sent you a LockedIn offer for ${role.title} (${app.fit}% fit). You have ${ACCEPT_DAYS} days to accept. Then it's just a written test, an AI video interview, and one final chat.`,
    });
    if (!quiet) {
      play('send');
      toast(`🧩 New LockedIn offer from ${biz.name}`);
    }
  }
}

/** Seeker taps "I'm interested" on a role. */
export function expressInterest(roleId) {
  const role = getRole(roleId);
  const biz = getBiz(role.businessId);
  const me = meCandidate();
  const fit = matchRole(me, role.skills, biz).score;
  if (biz.id === 'mine') {
    if (!state.apps.some((a) => a.roleId === roleId && a.candId === 'me'))
      state.apps.push({ id: nid('app'), bizId: 'mine', roleId, roleTitle: role.title, candId: 'me', stage: 'interested', fit, at: now() });
    toast(`👋 ${biz.name} can see you're interested`);
    play('send');
    return commit();
  }
  state.apps.push({ id: nid('app'), bizId: biz.id, roleId, roleTitle: role.title, candId: 'me', stage: 'interested', fit, at: now(), decideAt: now() + 3500 });
  play('send');
  toast(`👋 Sent to ${biz.name}. They reply to everyone.`);
  commit();
}

/** Candidate accepts a LockedIn offer: it becomes a LockFit match and the written test unlocks. */
export function acceptOffer(appId) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a || a.stage !== 'offered') return;
  a.stage = 'matched';
  a.matchedAt = now();
  state.celebrate = { appId, kind: 'match' };
  commit();
}

/** Candidate declines an offer; the employer is told and the application leaves the pipeline. */
export function declineOffer(appId) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  a.stage = 'declined';
  play('uncheck');
  toast('Offer declined. They’ll be told kindly.');
  commit();
}

/** Step 1 done: store the written-test result ({ score, ... }). */
export function completeTest(appId, result) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  a.test = result;
  a.stage = 'tested';
  commit();
}

/** Step 2 done: store the AI interview scores and feedback; the app is now ranked. */
export function completeInterview(appId, result) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  a.interview = result;
  a.stage = 'interviewed';
  a.total = totalScore(a);
  if (a.simulatedEmployer) a.finalInviteAt = now() + 7000;
  commit();
}

/** Step 3 done: the live call happened; store the employer's culture-fit rating and notes. */
export function completeFinal(appId, result) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  a.final = result;
  if (a.simulatedEmployer) a.decideAt = now() + 5000;
  commit();
}

// ---------------------------------------------------------------- employer side

/** Save an employer's Soul Search (their vision + the AI-built profile). Each search becomes an open role. */
export function createSearch(vision, profile, pay = '') {
  const s = { id: nid('srch'), vision, profile, pay, createdAt: now() };
  state.searches.unshift(s);
  commit();
  return s.id;
}

export function deleteSearch(id) {
  state.searches = state.searches.filter((s) => s.id !== id);
  state.apps = state.apps.filter((a) => a.roleId !== id);
  commit();
}

/** Employer sends LockedIn offers to the chosen LockFit candidates (each gets 3 days to accept). */
export function sendOffers(searchId, candIds) {
  candIds.forEach((cid, i) => sendOffer('mine', searchId, cid, { quiet: true, index: i }));
  play('send');
  toast(`🧩 ${candIds.length} LockedIn offer${candIds.length > 1 ? 's' : ''} sent · ${ACCEPT_DAYS} days to accept`);
  commit();
}

// ---------------------------------------------------------------- step 3: the one live interview

export const CALL_METHODS = { video: '🎥 Video call', phone: '📞 Phone call', person: '🏢 In person' };

/** Upcoming weekday time slots (10:00, 13:00, 15:30) for booking the final call. */
export function nextSlots(count = 9) {
  const out = [];
  const start = new Date(now());
  for (let day = 1; out.length < count && day < 21; day++) {
    const d = new Date(start);
    d.setDate(start.getDate() + day);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    for (const [h, m] of [[10, 0], [13, 0], [15, 30]]) {
      if (out.length >= count) break;
      const s = new Date(d);
      s.setHours(h, m, 0, 0);
      out.push(s.getTime());
    }
  }
  return out;
}
export const slotLabel = (ms) => new Date(ms).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
/** A free video room for the call (Jitsi Meet, no install needed). */
export const callLink = (a) => {
  const d = a.finalInvite?.details || '';
  return /^https?:\/\//i.test(d) ? d : `https://meet.jit.si/LockedIn-${a.id}`;
};
/** One line describing where the call happens, for cards and calendar invites. */
export const callWhere = (a) => {
  const inv = a.finalInvite || {};
  if (inv.method === 'phone') return inv.details ? `📞 ${inv.details}` : '📞 They’ll call you';
  if (inv.method === 'person') return inv.details ? `📍 ${inv.details}` : '📍 At their office';
  return /^https?:/i.test(inv.details || '') ? '🎥 Video link from the team' : '🎥 LockedIn video room';
};

/** Employer invites a candidate to the one live interview, offering a few time slots. */
export function inviteFinal(appId, { slots, method = 'video', details = '', note = '' } = {}) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  a.stage = 'final';
  a.finalInvitedAt = now();
  a.finalInvite = { slots: slots?.length ? slots : nextSlots(4), method, details, note, booked: null };
  if (a.sim) a.sim.book = now() + rand(5000, 10000);
  if (a.candId === 'me') {
    const biz = getBiz(a.bizId);
    message({
      from: biz.name,
      logo: biz.logo,
      roleTitle: a.roleTitle,
      kind: 'final',
      text: `You made the final round for ${a.roleTitle}! Pick a time for one live ${CALL_METHODS[method].slice(2).toLowerCase()} with ${biz.manager?.name || 'the team'}. It's the only live interview in the whole process.`,
    });
  }
  play('send');
  toast('📅 Final interview invite sent');
  commit();
}

/** Candidate picks one of the offered times. */
export function bookSlot(appId, ms) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  if (!a.finalInvite) a.finalInvite = { slots: nextSlots(4), method: 'video', note: '', booked: null };
  a.finalInvite.booked = ms;
  play('lock');
  toast(`📅 Booked: ${slotLabel(ms)}`);
  commit();
}

/** After the live call: the employer rates culture fit 1-5 (simulated employers decide on their own). */
export function markCallDone(appId, rating = 4, notes = '') {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  a.final = { score: rating * 20, rating, notes };
  if (a.simulatedEmployer) a.decideAt = now() + 4000;
  play('check');
  toast(a.simulatedEmployer ? '✅ Call done · they’re deciding' : `✅ Call logged · culture fit ${rating}/5`);
  commit();
}

/** Hire: the candidate joins the employer's Team, and everyone else still in that role hears back. */
export function hire(appId) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  a.stage = 'hired';
  a.hiredAt = now();
  const c = candById(a.candId);
  if (a.bizId === 'mine' && state.myBiz) {
    state.myBiz.team.push({ id: nid('t'), name: c.name, role: a.roleTitle, photo: c.photo, hired: true, appId, from: 'LockedIn', days: Math.max(1, Math.round((a.hiredAt - a.offeredAt) / DAY)) });
  }
  if (a.candId === 'me') {
    const biz = getBiz(a.bizId);
    message({ from: biz.name, logo: biz.logo, roleTitle: a.roleTitle, kind: 'hired', text: `🎉 You're hired as ${a.roleTitle}! Welcome to the team. Offer details are on the way.` });
  }
  state.celebrate = { appId, kind: 'hired' };
  commit();
}

/** Employer passes on a candidate; they get a kind message and keep their scores for future matches. */
export function passOn(appId) {
  const a = state.apps.find((x) => x.id === appId);
  if (!a) return;
  a.stage = 'passed';
  if (a.candId === 'me') {
    const biz = getBiz(a.bizId);
    message({ from: biz.name, logo: biz.logo, roleTitle: a.roleTitle, kind: 'feedback', text: `Thanks for going through the process for ${a.roleTitle}. We're going another direction, but your scores are saved to your profile for the next match.` });
  }
  play('uncheck');
  toast('Passed, with kind feedback sent');
  commit();
}

/** Attach the AI's one-line ranking notes ({ candidateId: note }) to the current role's applications. */
export function setRankNotes(notes) {
  for (const a of state.apps) if (notes[a.candId] && !a.note) a.note = notes[a.candId];
  commit();
}

export function addTeamMember(m) {
  state.myBiz.team.push({ id: nid('t'), hired: false, ...m });
  play('pop');
  toast(`👋 ${m.name} added to the team`);
  commit();
}

export function removeTeamMember(id) {
  state.myBiz.team = state.myBiz.team.filter((t) => t.id !== id);
  commit();
}

export function setBizTrait(trait, v) {
  state.myBiz.traits[trait] = v;
  commit();
}

/** Demo: fast-forward the hiring clock by one day. */
export function skipDay() {
  state.clockOffset = (state.clockOffset || 0) + DAY;
  play('swipe');
  toast('⏩ One day later…');
  tick();
  commit();
}

export function clearCelebrate() {
  state.celebrate = null;
  persist();
}

/**
 * Advances everything that happens "on its own": demo candidates accepting / testing / interviewing,
 * simulated employers replying, offers expiring. Runs every few seconds (see app.js).
 */
export function tick() {
  const t = now();
  let changed = false;
  const say = (text) => {
    toast(text);
    changed = true;
  };
  for (const a of state.apps) {
    const c = candById(a.candId);
    if (!c) continue;

    // Interest sent to a simulated business: they always answer.
    if (a.stage === 'interested' && a.decideAt && t >= a.decideAt) {
      const biz = getBiz(a.bizId);
      delete a.decideAt;
      if (a.fit >= 55) {
        a.stage = 'superseded'; // replaced by a real offer
        sendOffer(a.bizId, a.roleId, 'me');
      } else {
        a.stage = 'passed';
        message({ from: biz.name, logo: biz.logo, roleTitle: a.roleTitle, kind: 'feedback', text: `Thanks for your interest in ${a.roleTitle}! Your fit is ${a.fit}% right now. Build the skills in your daily grind and we'd love to hear from you again.` });
        say(`💬 ${biz.name} replied`);
      }
      changed = true;
    }

    if (a.stage === 'offered' && t > a.acceptBy) {
      a.stage = 'expired';
      changed = true;
      continue;
    }

    // Demo candidates progressing on their own.
    if (a.sim) {
      if (a.stage === 'offered' && t >= a.sim.accept) {
        a.stage = a.sim.willAccept ? 'matched' : 'declined';
        if (a.sim.willAccept) {
          play('lock');
          say(`🧩 ${c.name} accepted your offer`);
        } else changed = true;
      }
      if (a.stage === 'matched' && t >= a.sim.test) {
        a.test = { score: a.sim.testScore, correct: Math.round((a.sim.testScore / 100) * 5), total: 5 };
        a.stage = 'tested';
        changed = true;
      }
      if (a.stage === 'tested' && t >= a.sim.interview) {
        a.interview = { score: a.sim.interviewScore, feedback: 'Clear, friendly answers.', highlight: '' };
        a.stage = 'interviewed';
        a.total = totalScore(a);
        say(`🎥 ${c.name} finished the AI interview · ${a.total}`);
      }
      if (a.stage === 'final' && a.finalInvite && !a.finalInvite.booked && a.sim.book && t >= a.sim.book) {
        const s = a.finalInvite.slots;
        a.finalInvite.booked = s[Math.floor(Math.random() * Math.min(2, s.length))];
        say(`📅 ${c.name} booked a final interview: ${slotLabel(a.finalInvite.booked)}`);
      }
    }

    // A simulated employer moving YOU through their process.
    if (a.candId === 'me' && a.simulatedEmployer) {
      if (a.stage === 'interviewed' && a.finalInviteAt && t >= a.finalInviteAt) {
        delete a.finalInviteAt;
        if ((a.total ?? 0) >= 50) {
          a.stage = 'final';
          a.finalInvite = { slots: nextSlots(4), method: 'video', note: '', booked: null };
          const biz = getBiz(a.bizId);
          message({ from: biz.name, logo: biz.logo, roleTitle: a.roleTitle, kind: 'final', text: `The AI ranked you near the top for ${a.roleTitle}! Pick a time for one live video call with ${biz.manager?.name || 'the team'}. It's the only live interview in the process.` });
          play('send');
          say(`🎯 Final round invite from ${biz.name}`);
        } else {
          a.stage = 'passed';
          changed = true;
        }
      }
      if (a.stage === 'final' && a.final && a.decideAt && t >= a.decideAt) {
        delete a.decideAt;
        if (Math.round((a.total + a.final.score) / 2) >= 55) hire(a.id);
        else passOn(a.id);
        changed = true;
      }
    }
  }
  if (changed) commit();
}
