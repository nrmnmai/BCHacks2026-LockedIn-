import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { MarketJob } from './adzuna';
import {
  baseSkills,
  Business,
  BUSINESSES,
  Candidate,
  FieldId,
  LEVEL_XP,
  Person,
  Role,
  ROLES,
  Skill,
  Trait,
  TRAITS,
} from './data';
import { Goal, Horizon, PATHS, seedGoals } from './career';
import { matchRole } from './match';
import { play } from './sfx';
import { computeStreak, seedHistory, todayNum } from './streak';
import { dailyTasks, Task } from './tasks';

export type Mode = 'welcome' | 'seeker' | 'business';

export type Seeker = Person & {
  name: string;
  field: FieldId;
  xp: number;
  doneToday: string[];
  plan: { day: number; tasks: Task[] } | null;
  activeDays: number[];
  frozenDays: number[];
  freezes: number;
  xpByDay: Record<string, number>;
  target: number; // index into this field's career path: the long-term "north star"
  checks: string[]; // completed career milestones, "stage:index"
  goals: Goal[];
};

export type Application = {
  id: string;
  roleId: string;
  candidateId: string; // 'me' for the seeker using the app
  candidateName: string;
  score: number;
  status: 'new' | 'interested' | 'passed';
};

export type Message = {
  id: string;
  from: string;
  logo: string;
  roleTitle: string;
  kind: 'interest' | 'feedback';
  text: string;
  simulated: boolean;
};

type Persisted = {
  mode: Mode;
  seeker: Seeker | null;
  myBiz: Business | null;
  myRoles: Role[];
  applications: Application[];
  inbox: Message[];
  contacted: string[];
  saved: MarketJob[];
};

type Store = Persisted & {
  businesses: Business[];
  roles: Role[];
  toast: { id: number; text: string } | null;
  notify: (text: string) => void;
  startSeeker: (name: string, field: FieldId) => void;
  startBusiness: (b: Omit<Business, 'id' | 'verified'>) => void;
  leave: () => void;
  resetDemo: () => void;
  solve: (skill: Skill, xp: number, id: string) => void;
  ensurePlan: (day: number) => void;
  setSeekerTrait: (t: Trait, v: number) => void;
  setBizTrait: (t: Trait, v: number) => void;
  lockIn: (role: Role) => void;
  addRole: (r: Omit<Role, 'id' | 'businessId'>) => void;
  respond: (appId: string, status: 'interested' | 'passed') => void;
  reachOut: (c: Candidate, role: Role) => void;
  toggleSave: (job: MarketJob) => void;
  setTarget: (i: number) => void;
  toggleCheck: (id: string) => void;
  addGoal: (h: Horizon, text: string) => void;
  toggleGoal: (id: string) => void;
  removeGoal: (id: string) => void;
  getBiz: (id: string) => Business | undefined;
};

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside provider');
  return v;
};

const nid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ---- Persistence: localStorage on web so a refresh doesn't wipe the demo. (Swap for Supabase later.)
const KEY = 'lockedin-demo-v4';
type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
const ls: KV | undefined = Platform.OS === 'web' ? (globalThis as { localStorage?: KV }).localStorage : undefined;
function load(): Partial<Persisted> {
  try {
    return ls ? JSON.parse(ls.getItem(KEY) || '{}') : {};
  } catch {
    return {};
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const init = useRef(load()).current;
  const [mode, setMode] = useState<Mode>(init.mode ?? 'welcome');
  const [seeker, setSeeker] = useState<Seeker | null>(init.seeker ?? null);
  const [myBiz, setMyBiz] = useState<Business | null>(init.myBiz ?? null);
  const [myRoles, setMyRoles] = useState<Role[]>(init.myRoles ?? []);
  const [applications, setApplications] = useState<Application[]>(init.applications ?? []);
  const [inbox, setInbox] = useState<Message[]>(init.inbox ?? []);
  const [contacted, setContacted] = useState<string[]>(init.contacted ?? []);
  const [saved, setSaved] = useState<MarketJob[]>(init.saved ?? []);
  const [toast, setToast] = useState<Store['toast']>(null);

  useEffect(() => {
    try {
      ls?.setItem(KEY, JSON.stringify({ mode, seeker, myBiz, myRoles, applications, inbox, contacted, saved }));
    } catch {
      // storage full or blocked: the demo still works in memory
    }
  }, [mode, seeker, myBiz, myRoles, applications, inbox, contacted, saved]);

  const businesses = useMemo(() => (myBiz ? [...BUSINESSES, myBiz] : BUSINESSES), [myBiz]);
  const roles = useMemo(() => [...ROLES, ...myRoles], [myRoles]);
  const getBiz = useCallback((id: string) => businesses.find((b) => b.id === id), [businesses]);
  const notify = useCallback((text: string) => setToast({ id: Date.now(), text }), []);

  const startSeeker: Store['startSeeker'] = (name, field) => {
    setSeeker((prev) =>
      prev && prev.field === field
        ? { ...prev, name }
        : {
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
          }
    );
    setMode('seeker');
  };

  const startBusiness: Store['startBusiness'] = (b) => {
    setMyBiz((prev) => ({ ...b, id: prev?.id ?? 'mine', verified: false }));
    setMode('business');
  };

  const solve: Store['solve'] = (skill, xp, id) => {
    if (!seeker || seeker.doneToday.includes(id)) return;
    const day = todayNum();
    const before = computeStreak(seeker.activeDays, seeker.frozenDays, day);
    const activeDays = seeker.activeDays.includes(day) ? seeker.activeDays : [...seeker.activeDays, day];
    const after = computeStreak(activeDays, seeker.frozenDays, day);
    const oldLevel = Math.floor(seeker.xp / LEVEL_XP) + 1;
    const newXp = seeker.xp + xp;
    const newLevel = Math.floor(newXp / LEVEL_XP) + 1;
    let freezes = seeker.freezes;
    const earnedFreeze = after.current > before.current && after.current % 7 === 0 && freezes < 3;
    if (earnedFreeze) freezes++;
    setSeeker({
      ...seeker,
      xp: newXp,
      doneToday: [...seeker.doneToday, id],
      skills: { ...seeker.skills, [skill]: Math.min(5, seeker.skills[skill] + 0.5) },
      activeDays,
      freezes,
      xpByDay: { ...seeker.xpByDay, [day]: (seeker.xpByDay[day] ?? 0) + xp },
    });
    play(newLevel > oldLevel ? 'level' : after.current > before.current ? 'streak' : 'check');
    if (newLevel > oldLevel) notify(`⭐ Level up! You're level ${newLevel}`);
    else if (after.current > before.current) notify(`🔥 Streak extended to ${after.current} days${earnedFreeze ? ' · +1 ❄️ freeze' : ''}`);
    else notify(`+${xp} XP · ${skill} up`);
  };

  // Once per day: lock in today's checklist and spend a freeze if yesterday was missed.
  const ensurePlan: Store['ensurePlan'] = (day) =>
    setSeeker((p) => {
      if (!p || p.plan?.day === day) return p;
      const covered = new Set([...p.activeDays, ...p.frozenDays]);
      let { frozenDays, freezes } = p;
      if (!covered.has(day - 1) && covered.has(day - 2) && freezes > 0) {
        frozenDays = [...frozenDays, day - 1];
        freezes--;
      }
      return { ...p, frozenDays, freezes, plan: { day, tasks: dailyTasks(p.field, p.skills, day) }, doneToday: [] };
    });

  const setSeekerTrait: Store['setSeekerTrait'] = (t, v) =>
    setSeeker((p) => (p ? { ...p, traits: { ...p.traits, [t]: v } } : p));

  const setBizTrait: Store['setBizTrait'] = (t, v) =>
    setMyBiz((b) => (b ? { ...b, traits: { ...b.traits, [t]: v } } : b));

  const lockIn: Store['lockIn'] = (role) => {
    if (!seeker) return;
    const biz = getBiz(role.businessId) ?? null;
    const m = matchRole(seeker, role.skills, biz);
    const app: Application = { id: nid('app'), roleId: role.id, candidateId: 'me', candidateName: seeker.name, score: m.score, status: 'new' };
    setApplications((a) => [...a, app]);
    play('lock');
    notify(`🔒 Locked in on ${role.title}`);

    // Demo only: seeded businesses reply automatically, always with a real answer (no ghosting).
    if (biz?.verified) {
      setTimeout(() => {
        const interested = m.score >= 65;
        const gapText = m.gaps.length ? ` To be a stronger fit, build ${m.gaps.map((g) => g.skill).join(' and ')}.` : '';
        setApplications((all) => all.map((x) => (x.id === app.id ? { ...x, status: interested ? 'interested' : 'passed' } : x)));
        setInbox((i) => [
          {
            id: nid('msg'),
            from: biz.name,
            logo: biz.logo,
            roleTitle: role.title,
            kind: interested ? 'interest' : 'feedback',
            simulated: true,
            text: interested
              ? `Hi ${seeker.name}, your profile is a ${m.score}% match for ${role.title}. We would like to talk. Are you free this week?`
              : `Thanks for locking in, ${seeker.name}. Your match for ${role.title} was ${m.score}%, so we are going another direction for now.${gapText}`,
          },
          ...i,
        ]);
        play('send');
        notify(`💬 ${biz.name} replied`);
      }, 3000);
    }
  };

  const addRole: Store['addRole'] = (r) => {
    if (!myBiz) return;
    setMyRoles((rs) => [...rs, { ...r, id: nid('role'), businessId: myBiz.id }]);
    notify(`📋 Posted ${r.title}`);
  };

  const respond: Store['respond'] = (appId, status) => {
    const app = applications.find((a) => a.id === appId);
    setApplications((all) => all.map((a) => (a.id === appId ? { ...a, status } : a)));
    if (!app || !myBiz) return;
    const role = roles.find((r) => r.id === app.roleId);
    setInbox((i) => [
      {
        id: nid('msg'),
        from: myBiz.name,
        logo: myBiz.logo,
        roleTitle: role?.title ?? 'Role',
        kind: status === 'interested' ? 'interest' : 'feedback',
        simulated: false,
        text:
          status === 'interested'
            ? `Hi ${app.candidateName}, we reviewed your LockedIn profile for ${role?.title} (${app.score}% match) and would love to chat.`
            : `Thanks for your interest in ${role?.title}. We are moving forward with other candidates for now.`,
      },
      ...i,
    ]);
    notify('✉️ Reply sent');
  };

  const reachOut: Store['reachOut'] = (c, role) => {
    setContacted((x) => (x.includes(`${c.id}:${role.id}`) ? x : [...x, `${c.id}:${role.id}`]));
    notify(`👋 Intro sent to ${c.name}`);
  };

  const toggleSave: Store['toggleSave'] = (job) => {
    const has = saved.some((j) => j.id === job.id);
    setSaved((all) => (has ? all.filter((j) => j.id !== job.id) : [job, ...all]));
    play(has ? 'uncheck' : 'pop');
    notify(has ? 'Removed from saved' : '❤️ Saved to your inbox');
  };

  const patch = (fn: (p: Seeker) => Partial<Seeker>) => setSeeker((p) => (p ? { ...p, ...fn(p) } : p));
  const setTarget: Store['setTarget'] = (i) => {
    patch(() => ({ target: i }));
    notify(`🧭 North star set: ${seeker ? PATHS[seeker.field][i].title : ''}`);
  };
  const toggleCheck: Store['toggleCheck'] = (id) => {
    const had = seeker?.checks.includes(id);
    patch((p) => ({ checks: had ? p.checks.filter((x) => x !== id) : [...p.checks, id] }));
    play(had ? 'uncheck' : 'check');
    if (!had) notify('🏁 Milestone complete');
  };
  const addGoal: Store['addGoal'] = (horizon, text) =>
    patch((p) => ({ goals: [...p.goals, { id: nid('g'), horizon, text, done: false }] }));
  const toggleGoal: Store['toggleGoal'] = (id) => {
    const g = seeker?.goals.find((x) => x.id === id);
    patch((p) => ({ goals: p.goals.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }));
    play(g && !g.done ? 'check' : 'uncheck');
    if (g && !g.done) notify('🎯 Goal achieved');
  };
  const removeGoal: Store['removeGoal'] = (id) => patch((p) => ({ goals: p.goals.filter((x) => x.id !== id) }));

  const leave = () => setMode('welcome');

  const resetDemo = () => {
    try {
      ls?.removeItem(KEY);
    } catch {}
    setMode('welcome');
    setSeeker(null);
    setMyBiz(null);
    setMyRoles([]);
    setApplications([]);
    setInbox([]);
    setContacted([]);
    setSaved([]);
  };

  const value: Store = {
    mode, seeker, myBiz, myRoles, applications, inbox, contacted, saved, businesses, roles, toast,
    notify, startSeeker, startBusiness, leave, resetDemo, solve, ensurePlan, setSeekerTrait, setBizTrait,
    lockIn, addRole, respond, reachOut, toggleSave, setTarget, toggleCheck, addGoal, toggleGoal, removeGoal, getBiz,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const DEFAULT_TRAITS = Object.fromEntries(TRAITS.map((t) => [t, 3])) as Record<Trait, number>;
