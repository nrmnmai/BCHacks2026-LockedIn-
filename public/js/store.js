// All app state lives here, in one plain object, saved to localStorage.
// Screens read `state`, call the action functions below, and the app re-renders on commit().
import { baseSkills, BUSINESSES, LEVEL_XP, ROLES, TRAITS } from './data.js';
import { PATHS, seedGoals } from './career.js';
import { matchRole } from './match.js';
import { play } from './sfx.js';
import { computeStreak, seedHistory, todayNum } from './streak.js';
import { dailyTasks } from './tasks.js';
import { toast } from './ui.js';

const KEY = 'lockedin-html-v1';

const fresh = () => ({
  mode: 'welcome', // 'welcome' | 'seeker' | 'business'
  tab: 'today', // seeker tab
  bizTab: 'roles', // business tab
  seeker: null,
  myBiz: null,
  myRoles: [],
  applications: [],
  inbox: [],
  contacted: [],
  saved: [],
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

/** Save and re-render. Call after every change to `state`. */
export function commit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage blocked: the demo still works in memory
  }
  listeners.forEach((fn) => fn());
}

const nid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ---------------------------------------------------------------- lookups

export const businesses = () => (state.myBiz ? [...BUSINESSES, state.myBiz] : BUSINESSES);
export const roles = () => [...ROLES, ...state.myRoles];
export const getBiz = (id) => businesses().find((b) => b.id === id);
export const level = () => Math.floor((state.seeker?.xp || 0) / LEVEL_XP) + 1;
export const streak = () => (state.seeker ? computeStreak(state.seeker.activeDays, state.seeker.frozenDays, todayNum()) : null);
export const DEFAULT_TRAITS = Object.fromEntries(TRAITS.map((t) => [t, 3]));

// ---------------------------------------------------------------- navigation

export function setTab(tab) {
  if (state.mode === 'business') state.bizTab = tab;
  else state.tab = tab;
  commit();
}

export function leave() {
  state.mode = 'welcome';
  commit();
}

export function resetDemo() {
  localStorage.removeItem(KEY);
  Object.assign(state, fresh());
  commit();
}

// ---------------------------------------------------------------- onboarding

export function startSeeker(name, field) {
  const prev = state.seeker;
  if (prev && prev.field === field) prev.name = name;
  else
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
    };
  state.mode = 'seeker';
  state.tab = 'today';
  commit();
}

export function startBusiness(b) {
  state.myBiz = { ...b, id: state.myBiz?.id ?? 'mine', verified: false };
  state.mode = 'business';
  state.bizTab = 'roles';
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
  localStorage.setItem(KEY, JSON.stringify(state));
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
  p.skills[task.skill] = Math.min(5, p.skills[task.skill] + 0.5);
  p.xpByDay[day] = (p.xpByDay[day] || 0) + task.xp;
  const earnedFreeze = after.current > before.current && after.current % 7 === 0 && p.freezes < 3;
  if (earnedFreeze) p.freezes++;
  const newLevel = level();

  play(newLevel > oldLevel ? 'level' : after.current > before.current ? 'streak' : 'check');
  if (newLevel > oldLevel) toast(`⭐ Level up! You're level ${newLevel}`);
  else if (after.current > before.current) toast(`🔥 Streak extended to ${after.current} days${earnedFreeze ? ' · +1 ❄️ freeze' : ''}`);
  else toast(`+${task.xp} XP · ${task.skill} up`);
  commit();
}

export function setSeekerTrait(trait, v) {
  state.seeker.traits[trait] = v;
  commit();
}

// ---------------------------------------------------------------- matching + inbox

export function lockIn(roleId) {
  const p = state.seeker;
  const role = roles().find((r) => r.id === roleId);
  if (!p || !role) return;
  const biz = getBiz(role.businessId) || null;
  const m = matchRole(p, role.skills, biz);
  const app = { id: nid('app'), roleId: role.id, candidateId: 'me', candidateName: p.name, score: m.score, status: 'new' };
  state.applications.push(app);
  play('lock');
  toast(`🔒 Locked in on ${role.title}`);
  commit();

  // Demo only: seeded businesses reply automatically, always with a real answer (no ghosting).
  if (biz?.verified) {
    setTimeout(() => {
      const interested = m.score >= 65;
      const gapText = m.gaps.length ? ` To be a stronger fit, build ${m.gaps.map((g) => g.skill).join(' and ')}.` : '';
      const a = state.applications.find((x) => x.id === app.id);
      if (a) a.status = interested ? 'interested' : 'passed';
      state.inbox.unshift({
        id: nid('msg'),
        from: biz.name,
        logo: biz.logo,
        roleTitle: role.title,
        kind: interested ? 'interest' : 'feedback',
        simulated: true,
        text: interested
          ? `Hi ${p.name}, your profile is a ${m.score}% match for ${role.title}. We would like to talk. Are you free this week?`
          : `Thanks for locking in, ${p.name}. Your match for ${role.title} was ${m.score}%, so we are going another direction for now.${gapText}`,
      });
      play('send');
      toast(`💬 ${biz.name} replied`);
      commit();
    }, 3000);
  }
}

export function toggleSave(job) {
  const has = state.saved.some((j) => j.id === job.id);
  state.saved = has ? state.saved.filter((j) => j.id !== job.id) : [job, ...state.saved];
  play(has ? 'uncheck' : 'pop');
  toast(has ? 'Removed from saved' : '❤️ Saved to your inbox');
  commit();
  return !has;
}

// ---------------------------------------------------------------- career

export function setTarget(i) {
  state.seeker.target = i;
  play('pop');
  toast(`🧭 North star set: ${PATHS[state.seeker.field][i].title}`);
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

// ---------------------------------------------------------------- business side

export function setBizTrait(trait, v) {
  state.myBiz.traits[trait] = v;
  commit();
}

export function addRole(r) {
  state.myRoles.push({ ...r, id: nid('role'), businessId: state.myBiz.id });
  play('send');
  toast(`📋 Posted ${r.title}`);
  commit();
}

export function respond(appId, status) {
  const app = state.applications.find((a) => a.id === appId);
  if (!app) return;
  app.status = status;
  const role = roles().find((r) => r.id === app.roleId);
  state.inbox.unshift({
    id: nid('msg'),
    from: state.myBiz.name,
    logo: state.myBiz.logo,
    roleTitle: role?.title ?? 'Role',
    kind: status === 'interested' ? 'interest' : 'feedback',
    simulated: false,
    text:
      status === 'interested'
        ? `Hi ${app.candidateName}, we reviewed your LockedIn profile for ${role?.title} (${app.score}% match) and would love to chat.`
        : `Thanks for your interest in ${role?.title}. We are moving forward with other candidates for now.`,
  });
  play('send');
  toast('✉️ Reply sent');
  commit();
}

export function reachOut(candidate, roleId) {
  const key = `${candidate.id}:${roleId}`;
  if (!state.contacted.includes(key)) state.contacted.push(key);
  play('send');
  toast(`👋 Intro sent to ${candidate.name}`);
  commit();
}
