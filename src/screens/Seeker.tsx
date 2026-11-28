import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Linking, Text, View } from 'react-native';
import { fieldOf, LEVEL_XP, POOL, Skill, TRAIT_HINTS, TRAITS, Trait } from '../data';
import { matchRole } from '../match';
import { useStore } from '../store';
import { computeStreak, todayNum } from '../streak';
import { Task, TIER_NAMES } from '../tasks';
import { currentStage, PATHS } from '../career';
import { AppShell, Bar, Btn, Burst, C, FloatUp, glow, Grid, Mini, nativeDriver, s, ScoreBadge, textGlow, useLayout, Press } from '../ui';
import Doomscroll from './Doomscroll';
import Career from './Career';
import StreakScreen from './Streak';

type Tab = 'today' | 'perfect' | 'scroll' | 'career' | 'inbox' | 'profile';

export default function SeekerApp() {
  const { seeker, inbox, saved, leave, ensurePlan } = useStore();
  const [tab, setTab] = useState<Tab>('today');

  useEffect(() => {
    ensurePlan(todayNum());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seeker?.field, seeker?.plan?.day]);

  if (!seeker) return null;
  const level = Math.floor(seeker.xp / LEVEL_XP) + 1;
  const st = computeStreak(seeker.activeDays, seeker.frozenDays, todayNum());

  const headerRight = (
    <>
      <Press onPress={() => setTab('profile')} style={[s.pill, st.atRisk && { borderColor: C.warn }, st.doneToday && glow(C.fire, 16, '44')]}>
        <Text style={[s.pillText, { color: st.doneToday ? C.fire : st.atRisk ? C.warn : C.text }]}>🔥 {st.current}</Text>
      </Press>
      <View style={s.pill}>
        <Text style={s.pillText}>⭐ Lv {level}</Text>
      </View>
    </>
  );

  const sidebarFooter = (
    <Press onPress={() => setTab('profile')} style={[s.card, { marginTop: 0, padding: 14 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#0B0D10', fontWeight: '900', fontSize: 16 }}>{seeker.name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.text, fontWeight: '800' }} numberOfLines={1}>
            {seeker.name}
          </Text>
          <Text style={s.dim}>
            {fieldOf(seeker.field).emoji} Level {level}
          </Text>
        </View>
      </View>
      <Bar pct={((seeker.xp % LEVEL_XP) / LEVEL_XP) * 100} h={6} />
      <Text style={[s.dim, { fontSize: 11, marginTop: 4 }]}>
        {seeker.xp % LEVEL_XP}/{LEVEL_XP} XP to level {level + 1}
      </Text>
    </Press>
  );

  return (
    <AppShell
      tab={tab}
      setTab={setTab}
      onLogo={leave}
      headerRight={headerRight}
      sidebarFooter={sidebarFooter}
      fullBleed={tab === 'scroll'}
      nav={[
        { id: 'today', icon: '✅', label: 'Today' },
        { id: 'perfect', icon: '💚', label: 'Perfect Matches', short: 'Perfect' },
        { id: 'scroll', icon: '📱', label: 'Doomscroll', short: 'Scroll' },
        { id: 'career', icon: '🧭', label: 'Career' },
        { id: 'inbox', icon: '💬', label: 'Inbox', badge: inbox.length + saved.length || undefined },
        { id: 'profile', icon: '🔥', label: 'Profile & Streak', short: 'Me' },
      ]}
    >
      {tab === 'today' && <Today go={setTab} />}
      {tab === 'career' && <Career goToday={() => setTab('today')} />}
      {tab === 'perfect' && <Perfect goGrind={() => setTab('today')} goInbox={() => setTab('inbox')} />}
      {tab === 'scroll' && <Doomscroll goGrind={() => setTab('today')} goToday={() => setTab('today')} />}
      {tab === 'inbox' && <Inbox go={setTab} />}
      {tab === 'profile' && <Profile goToday={() => setTab('today')} />}
    </AppShell>
  );
}

// ---------------------------------------------------------------- Today (daily to-do list)

function Today({ go }: { go: (t: Tab) => void }) {
  const { seeker, solve, roles, getBiz } = useStore();
  const { isDesktop } = useLayout();
  const sk = seeker!;
  const f = fieldOf(sk.field);
  const st = computeStreak(sk.activeDays, sk.frozenDays, todayNum());
  const tasks = sk.plan?.tasks ?? [];
  const done = tasks.filter((t) => sk.doneToday.includes(t.id));
  const minutesLeft = tasks.filter((t) => !sk.doneToday.includes(t.id)).reduce((n, t) => n + t.minutes, 0);
  const allDone = tasks.length > 0 && done.length === tasks.length;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const best = useMemo(
    () =>
      roles
        .map((r) => {
          const b = getBiz(r.businessId)!;
          return { r, b, m: matchRole(sk, r.skills, b) };
        })
        .sort((a, b) => b.m.score - a.m.score)[0],
    [roles, getBiz, sk]
  );

  const left = (
    <View>
      <Text style={s.h1}>
        {greet}, {sk.name} 👋
      </Text>
      <Text style={s.dim}>
        {f.emoji} {f.name} · today's list targets your weakest skills so your matches improve fastest
      </Text>

      <View
        style={[
          s.card,
          { borderColor: allDone ? C.lime : st.atRisk ? 'rgba(255,176,32,0.5)' : 'rgba(255,255,255,0.07)', flexDirection: 'row', alignItems: 'center', gap: 16 },
          allDone ? glow(C.lime, 30, '33') : st.atRisk ? glow(C.warn, 26, '22') : null,
        ]}
      >
        <View style={[{ width: 72, height: 72, borderRadius: 36, borderWidth: 6, borderColor: done.length ? C.lime : C.line, alignItems: 'center', justifyContent: 'center' }, done.length > 0 && glow(C.lime, 18, '55')]}>
          <Text style={{ color: C.text, fontWeight: '900', fontSize: 20 }}>
            {done.length}/{tasks.length}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.h2, { marginTop: 0 }]}>
            {allDone ? 'Day complete 🎉' : st.atRisk ? `🔥 ${st.current}-day streak at risk` : `🔥 ${st.current}-day streak · secured`}
          </Text>
          <Text style={s.dim}>
            {allDone ? 'Everything ticked. New tasks tomorrow.' : st.atRisk ? 'Tick one task to keep it alive.' : `About ${minutesLeft} min left today.`}
          </Text>
          <Bar pct={tasks.length ? (done.length / tasks.length) * 100 : 0} h={8} />
        </View>
      </View>

      <Text style={s.section}>Today's grind</Text>
      {tasks.map((t) => (
        <TaskRow key={t.id} t={t} done={sk.doneToday.includes(t.id)} onDo={() => solve(t.skill, t.xp, t.id)} />
      ))}
      <Text style={[s.dim, { marginTop: 14 }]}>Tick a task once you've actually done it. Tasks get harder as your skill level rises.</Text>
    </View>
  );

  const focus = Array.from(new Set(tasks.map((t) => t.skill))).slice(0, 3) as Skill[];

  const right = (
    <View style={{ marginTop: isDesktop ? 50 : 8 }}>
      {best && (
        <Press onPress={() => go('perfect')} style={[s.card, { borderColor: best.m.score >= 75 ? C.lime : C.line }]}>
          <Text style={s.tag}>Your top match right now</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 10 }}>
            <Text style={{ fontSize: 32 }}>{best.b.logo}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[s.h2, { marginTop: 0 }]}>{best.r.title}</Text>
              <Text style={s.dim}>{best.b.name}</Text>
            </View>
            <ScoreBadge score={best.m.score} />
          </View>
          <Text style={[s.dim, { marginTop: 10, color: C.lime }]}>View perfect matches →</Text>
        </Press>
      )}
      <View style={s.card}>
        <Text style={s.tag}>Skill focus today</Text>
        {focus.map((k) => (
          <View key={k} style={{ marginTop: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={s.text}>{k}</Text>
              <Text style={s.dim}>L{sk.skills[k].toFixed(1)}</Text>
            </View>
            <Bar pct={(sk.skills[k] / 5) * 100} h={6} />
          </View>
        ))}
      </View>
      <Press onPress={() => go('career')} style={[s.card, { borderColor: 'rgba(92,200,255,0.3)' }]}>
        <Text style={[s.tag, { color: C.ice }]}>🧭 North star</Text>
        <Text style={[s.h2, textGlow(C.ice, 14)]}>{PATHS[sk.field][Math.max(sk.target, currentStage(PATHS[sk.field], sk.skills))].title}</Text>
        <Text style={s.dim}>Now: {PATHS[sk.field][currentStage(PATHS[sk.field], sk.skills)].title} · see your path →</Text>
      </Press>
      <Press onPress={() => go('scroll')} style={[s.card, { backgroundColor: 'rgba(40,24,80,0.45)', borderColor: 'rgba(160,120,255,0.3)' }, glow('#8C5CFF', 30, '22')]}>
        <Text style={{ fontSize: 26 }}>📱</Text>
        <Text style={s.h2}>Doomscroll jobs</Text>
        <Text style={s.dim}>Reels, but every post is a job with a fit score. Do your grind first 😉</Text>
      </Press>
    </View>
  );

  if (isDesktop) {
    return (
      <View style={{ flexDirection: 'row', gap: 28, alignItems: 'flex-start' }}>
        <View style={{ flex: 1.6 }}>{left}</View>
        <View style={{ flex: 1 }}>{right}</View>
      </View>
    );
  }
  return (
    <View>
      {left}
      {right}
    </View>
  );
}

function TaskRow({ t, done, onDo }: { t: Task; done: boolean; onDo: () => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const [fired, setFired] = useState(0);
  const press = () => {
    if (done) return;
    setFired(Date.now());
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.35, duration: 110, useNativeDriver: nativeDriver }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: nativeDriver }),
    ]).start();
    onDo();
  };
  return (
    <Press
      onPress={press}
      sound={null}
      squish={0.98}
      style={[
        s.card,
        { flexDirection: 'row', alignItems: 'center', marginTop: 10, padding: 16 },
        done && [{ borderColor: 'rgba(198,255,61,0.35)', backgroundColor: 'rgba(198,255,61,0.07)' }, glow(C.lime, 20, '1f')],
      ]}
    >
      <Animated.View
        style={{
          width: 30,
          height: 30,
          borderRadius: 9,
          borderWidth: 2,
          borderColor: done ? C.lime : C.dim,
          backgroundColor: done ? C.lime : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: 14,
          transform: [{ scale }],
          ...(done ? (glow(C.lime, 14, '99') as object) : {}),
        }}
      >
        {done && <Text style={{ color: '#0B0D10', fontWeight: '900' }}>✓</Text>}
        <Burst trigger={fired} />
      </Animated.View>
      <FloatUp trigger={fired} text={`+${t.xp} XP`} />
      <View style={{ flex: 1 }}>
        <Text style={[s.text, { fontWeight: '600' }, done && { color: C.dim, textDecorationLine: 'line-through' }]}>{t.text}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          <Tag label={t.skill} />
          <Tag label={TIER_NAMES[t.tier]} />
          <Tag label={`⏱ ${t.minutes} min`} />
          <Tag label={`+${t.xp} XP`} lime />
        </View>
      </View>
    </Press>
  );
}

function Tag({ label, lime }: { label: string; lime?: boolean }) {
  return (
    <View style={{ backgroundColor: lime ? 'rgba(198,255,61,0.12)' : C.card2, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Text style={{ color: lime ? C.lime : C.dim, fontSize: 11, fontWeight: '800' }}>{label}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- Perfect matches (businesses on LockedIn)

function Perfect({ goGrind, goInbox }: { goGrind: () => void; goInbox: () => void }) {
  const { seeker, roles, getBiz, applications, lockIn } = useStore();
  const { isDesktop } = useLayout();

  const list = useMemo(
    () =>
      roles
        .map((role) => {
          const biz = getBiz(role.businessId)!;
          const m = matchRole(seeker!, role.skills, biz);
          const others = POOL.map((c) => matchRole(c, role.skills, biz).score);
          const rank = 1 + others.filter((x) => x > m.score).length;
          return { role, biz, m, rank, of: others.length + 1 };
        })
        .sort((a, b) => b.m.score - a.m.score),
    [roles, seeker, getBiz]
  );

  const applied = (roleId: string) => applications.some((a) => a.roleId === roleId && a.candidateId === 'me');
  const perfect = list.filter((x) => x.m.score >= 75);
  const growing = list.filter((x) => x.m.score < 75);

  const card = ({ role, biz, m, rank, of }: (typeof list)[number]) => (
    <View key={role.id} style={[s.card, m.score >= 75 && [{ borderColor: 'rgba(198,255,61,0.45)' }, glow(C.lime, 30, '22')]]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
          <View style={{ width: 50, height: 50, borderRadius: 14, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
            <Text style={{ fontSize: 28 }}>{biz.logo}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.h2, { marginTop: 0 }]}>{role.title}</Text>
            <Text style={s.dim}>
              {biz.name} {biz.verified ? '✔︎' : ''} · {biz.location}
            </Text>
          </View>
        </View>
        <ScoreBadge score={m.score} />
      </View>
      <Text style={[s.text, { marginTop: 12 }]}>{role.blurb}</Text>
      <Text style={[s.dim, { marginTop: 4 }]}>
        {role.pay} · ✅ {biz.perk}
      </Text>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
        <Mini label="Skills" v={m.skillScore} />
        <Mini label="Culture" v={m.cultureScore ?? 0} />
      </View>
      <Text style={[s.dim, { marginTop: 12 }]}>
        🤝 They'd see you as #{rank} of {of} candidates
      </Text>
      {m.strengths.length > 0 && <Text style={[s.dim, { marginTop: 4 }]}>💪 {m.strengths.join(' · ')}</Text>}
      {m.gaps.length > 0 && (
        <Press onPress={goGrind}>
          <Text style={[s.dim, { marginTop: 4, color: C.warn }]}>
            🎯 Close the gap: {m.gaps.map((g) => `${g.skill} (L${Math.floor(g.have)} → L${g.need})`).join(', ')}
          </Text>
        </Press>
      )}
      {applied(role.id) ? (
        <Press onPress={goInbox} style={[s.btn, { backgroundColor: C.limeDark, borderColor: C.lime, borderWidth: 1 }]}>
          <Text style={{ color: C.lime, fontWeight: '800' }}>🔒 Locked in · check your inbox</Text>
        </Press>
      ) : (
        <Btn label="🔒 Lock in" onPress={() => lockIn(role)} />
      )}
    </View>
  );

  return (
    <View>
      <Text style={s.h1}>Perfect Matches 💚</Text>
      <Text style={[s.dim, { maxWidth: 680 }]}>
        Businesses on LockedIn that wrote down exactly what they need and how their team works. Both sides are ranked, every lock-in gets a reply, and nobody gets spammed.
      </Text>

      {perfect.length > 0 && (
        <>
          <Text style={s.section}>Perfect fit · 75%+</Text>
          <Grid cols={isDesktop ? 2 : 1}>{perfect.map(card)}</Grid>
        </>
      )}
      {growing.length > 0 && (
        <>
          <Text style={s.section}>{perfect.length ? 'Grow into these' : 'Closest so far · keep grinding to unlock perfect matches'}</Text>
          <Grid cols={isDesktop ? 2 : 1}>{growing.map(card)}</Grid>
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- Inbox

function Inbox({ go }: { go: (t: Tab) => void }) {
  const { inbox, saved, toggleSave } = useStore();
  const { isDesktop } = useLayout();
  const messages = (
    <View>
      <Text style={s.section}>Messages</Text>
      {inbox.length === 0 && (
        <Press onPress={() => go('perfect')} style={s.card}>
          <Text style={s.text}>Nothing yet. Lock in on a role in Perfect Matches →</Text>
        </Press>
      )}
      {inbox.map((m) => (
        <View key={m.id} style={[s.card, m.kind === 'interest' && { borderColor: C.lime }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 28, marginRight: 10 }}>{m.logo}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[s.h2, { marginTop: 0 }]}>{m.from}</Text>
              <Text style={s.dim}>
                Re: {m.roleTitle}
                {m.simulated ? ' · simulated reply (demo)' : ''}
              </Text>
            </View>
            <Text style={{ fontSize: 20 }}>{m.kind === 'interest' ? '🎉' : '📝'}</Text>
          </View>
          <Text style={[s.text, { marginTop: 10 }]}>{m.text}</Text>
        </View>
      ))}
    </View>
  );
  const savedList = (
    <View>
      <Text style={s.section}>Saved from Doomscroll · {saved.length}</Text>
      {saved.length === 0 && (
        <Press onPress={() => go('scroll')} style={s.card}>
          <Text style={s.text}>Double-tap a job in Doomscroll to save it here →</Text>
        </Press>
      )}
      {saved.map((j) => (
        <View key={j.id} style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.text, { fontWeight: '800' }]}>{j.title}</Text>
            <Text style={s.dim}>
              {j.company} · {j.pay}
            </Text>
          </View>
          <Press onPress={() => j.url.startsWith('http') && Linking.openURL(j.url)} style={s.pill}>
            <Text style={s.pillText}>Apply ↗</Text>
          </Press>
          <Press onPress={() => toggleSave(j)}>
            <Text style={{ fontSize: 20 }}>❤️</Text>
          </Press>
        </View>
      ))}
    </View>
  );
  return (
    <View>
      <Text style={s.h1}>Inbox</Text>
      <Text style={s.dim}>Every lock-in gets a real answer. No ghosting.</Text>
      <Grid cols={isDesktop ? 2 : 1}>
        {messages}
        {savedList}
      </Grid>
    </View>
  );
}

// ---------------------------------------------------------------- Profile

function Profile({ goToday }: { goToday: () => void }) {
  const { seeker, setSeekerTrait, resetDemo } = useStore();
  const { isDesktop } = useLayout();
  const f = fieldOf(seeker!.field);
  const shown = Array.from(new Set([...f.skills, 'Communication'])) as Skill[];
  const level = Math.floor(seeker!.xp / LEVEL_XP) + 1;

  const skills = (
    <View style={s.card}>
      <Text style={s.tag}>Verified skills</Text>
      <Text style={[s.dim, { marginTop: 4 }]}>Grow from daily tasks, not self-claims.</Text>
      {shown.map((k) => (
        <View key={k} style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={s.text}>{k}</Text>
            <Text style={s.dim}>L{seeker!.skills[k].toFixed(1)} / 5</Text>
          </View>
          <Bar pct={(seeker!.skills[k] / 5) * 100} />
        </View>
      ))}
    </View>
  );

  const traits = (
    <View style={s.card}>
      <Text style={s.tag}>How you like to work</Text>
      <Text style={[s.dim, { marginTop: 4 }]}>Drives culture fit. Be honest, it gets you the right job.</Text>
      {TRAITS.map((t: Trait) => (
        <View key={t} style={{ marginTop: 14 }}>
          <Text style={s.text}>{t}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[s.dim, { fontSize: 11 }]}>{TRAIT_HINTS[t][0]}</Text>
            <Text style={[s.dim, { fontSize: 11 }]}>{TRAIT_HINTS[t][1]}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            {[1, 2, 3, 4, 5].map((v) => (
              <Press
                key={v}
                onPress={() => setSeekerTrait(t, v)}
                style={[s.dot, { flex: 1 }, seeker!.traits[t] === v && { backgroundColor: C.lime, borderColor: C.lime }]}
              >
                <Text style={{ color: seeker!.traits[t] === v ? '#0B0D10' : C.dim, fontWeight: '700' }}>{v}</Text>
              </Press>
            ))}
          </View>
        </View>
      ))}
    </View>
  );

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={[{ width: 72, height: 72, borderRadius: 36, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }, glow(C.lime, 28, '77')]}>
          <Text style={{ color: '#0B0D10', fontWeight: '900', fontSize: 30 }}>{seeker!.name.charAt(0).toUpperCase()}</Text>
        </View>
        <View>
          <Text style={s.h1}>{seeker!.name}</Text>
          <Text style={s.dim}>
            {f.emoji} {f.name} · Level {level} · {seeker!.xp} XP · open to work
          </Text>
        </View>
      </View>
      <Text style={s.section}>Streak</Text>
      <StreakScreen goToday={goToday} embedded />
      <Text style={s.section}>Skills & work style</Text>
      <Grid cols={isDesktop ? 2 : 1}>
        {skills}
        {traits}
      </Grid>
      <View style={{ maxWidth: 320 }}>
        <Btn label="Reset demo data" kind="ghost" onPress={resetDemo} />
      </View>
      <Text style={[s.dim, { marginTop: 8, fontSize: 12 }]}>New accounts start with some demo streak history so the Streak tab has something to show.</Text>
    </View>
  );
}
