import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ALL_SKILLS,
  ALL_TRAITS,
  CHALLENGES,
  JOBS,
  LEVEL_XP,
  Skill,
  TRAIT_HINTS,
  Trait,
} from './src/data';
import { matchJob, Profile } from './src/match';

const C = {
  bg: '#0B0D10',
  card: '#14181D',
  line: '#232A32',
  text: '#F2F5F7',
  dim: '#8A96A3',
  lime: '#C6FF3D',
  limeDark: '#1B2A05',
  warn: '#FFB020',
  bad: '#FF5C5C',
};

type Tab = 'grind' | 'matches' | 'profile';

export default function App() {
  const [tab, setTab] = useState<Tab>('grind');
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(3);
  const [doneToday, setDoneToday] = useState<string[]>([]);
  const [profile, setProfile] = useState<Profile>({
    skills: { Algorithms: 2, React: 3, SQL: 1, Python: 2, 'System Design': 1, Communication: 3 },
    traits: { Collaboration: 4, Independence: 3, Pace: 4, Structure: 2 },
  });
  const [locked, setLocked] = useState<string[]>([]);
  const [passed, setPassed] = useState<string[]>([]);

  const level = Math.floor(xp / LEVEL_XP) + 1;

  function onSolved(skill: Skill, gain: number, id: string) {
    setXp((x) => x + gain);
    setDoneToday((d) => [...d, id]);
    setProfile((p) => ({ ...p, skills: { ...p.skills, [skill]: Math.min(5, p.skills[skill] + 0.5) } }));
    if (doneToday.length === 0) setStreak((s) => s + 1);
  }

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <View style={s.shell}>
        <Header xp={xp} level={level} streak={streak} />
        <ScrollView contentContainerStyle={s.body}>
          {tab === 'grind' && <Grind doneToday={doneToday} onSolved={onSolved} />}
          {tab === 'matches' && (
            <Matches
              profile={profile}
              locked={locked}
              passed={passed}
              onLock={(id) => setLocked((l) => [...l, id])}
              onPass={(id) => setPassed((p) => [...p, id])}
              goGrind={() => setTab('grind')}
            />
          )}
          {tab === 'profile' && (
            <ProfileScreen
              profile={profile}
              level={level}
              setTrait={(t, v) => setProfile((p) => ({ ...p, traits: { ...p.traits, [t]: v } }))}
            />
          )}
        </ScrollView>
        <TabBar tab={tab} setTab={setTab} lockedCount={locked.length} />
      </View>
    </SafeAreaView>
  );
}

function Header({ xp, level, streak }: { xp: number; level: number; streak: number }) {
  const pct = ((xp % LEVEL_XP) / LEVEL_XP) * 100;
  return (
    <View style={s.header}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={s.logo}>
          Locked<Text style={{ color: C.lime }}>In</Text> 🔒
        </Text>
        <View style={s.pill}>
          <Text style={s.pillText}>🔥 {streak} day streak</Text>
        </View>
      </View>
      <View style={{ marginTop: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={s.dim}>Level {level}</Text>
          <Text style={s.dim}>
            {xp % LEVEL_XP}/{LEVEL_XP} XP
          </Text>
        </View>
        <View style={s.barBg}>
          <View style={[s.barFill, { width: `${pct}%` }]} />
        </View>
      </View>
    </View>
  );
}

function Grind({
  doneToday,
  onSolved,
}: {
  doneToday: string[];
  onSolved: (skill: Skill, xp: number, id: string) => void;
}) {
  // Two daily challenges, picked by day so they rotate.
  const day = Math.floor(Date.now() / 86400000);
  const today = useMemo(
    () => [CHALLENGES[day % CHALLENGES.length], CHALLENGES[(day + 3) % CHALLENGES.length]],
    [day]
  );
  const left = today.filter((c) => !doneToday.includes(c.id)).length;

  return (
    <View>
      <Text style={s.h1}>Today's grind</Text>
      <Text style={s.dim}>
        {left === 0 ? 'Done for today. Streak safe. Come back tomorrow.' : `${left} quick rep${left > 1 ? 's' : ''} left · about 5 min`}
      </Text>
      {today.map((c) => (
        <ChallengeCard key={c.id} c={c} done={doneToday.includes(c.id)} onSolved={onSolved} />
      ))}
    </View>
  );
}

function ChallengeCard({
  c,
  done,
  onSolved,
}: {
  c: (typeof CHALLENGES)[number];
  done: boolean;
  onSolved: (skill: Skill, xp: number, id: string) => void;
}) {
  const [pick, setPick] = useState<number | null>(null);
  const answered = pick !== null;
  const correct = pick === c.answer;

  function choose(i: number) {
    if (answered || done) return;
    setPick(i);
    if (i === c.answer) onSolved(c.skill, c.xp, c.id);
  }

  return (
    <View style={s.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.tag}>{c.skill}</Text>
        <Text style={[s.tag, { color: C.lime }]}>+{c.xp} XP</Text>
      </View>
      <Text style={s.h2}>{c.title}</Text>
      <Text style={s.text}>{c.question}</Text>
      {c.code && (
        <View style={s.code}>
          <Text style={s.codeText}>{c.code}</Text>
        </View>
      )}
      {c.options.map((o, i) => {
        const isPick = pick === i;
        const showRight = answered && i === c.answer;
        const showWrong = answered && isPick && !correct;
        return (
          <Pressable
            key={i}
            onPress={() => choose(i)}
            style={[
              s.option,
              showRight && { borderColor: C.lime, backgroundColor: C.limeDark },
              showWrong && { borderColor: C.bad },
            ]}
          >
            <Text style={s.text}>{o}</Text>
          </Pressable>
        );
      })}
      {answered && (
        <View style={{ marginTop: 10 }}>
          <Text style={{ color: correct ? C.lime : C.warn, fontWeight: '700' }}>
            {correct ? 'Locked in. Skill up.' : 'Not quite. Here is why:'}
          </Text>
          <Text style={[s.dim, { marginTop: 4 }]}>{c.explain}</Text>
        </View>
      )}
      {done && !answered && <Text style={[s.dim, { marginTop: 8 }]}>Completed today.</Text>}
    </View>
  );
}

function Matches({
  profile,
  locked,
  passed,
  onLock,
  onPass,
  goGrind,
}: {
  profile: Profile;
  locked: string[];
  passed: string[];
  onLock: (id: string) => void;
  onPass: (id: string) => void;
  goGrind: () => void;
}) {
  const ranked = useMemo(
    () =>
      JOBS.map((j) => ({ job: j, m: matchJob(profile, j) }))
        .filter(({ job }) => !passed.includes(job.id))
        .sort((a, b) => b.m.score - a.m.score),
    [profile, passed]
  );

  return (
    <View>
      <Text style={s.h1}>Your matches</Text>
      <Text style={s.dim}>Ranked by skills and culture fit. No endless scroll, no feed.</Text>
      {ranked.length === 0 && <Text style={[s.text, { marginTop: 20 }]}>No more matches today. Keep grinding to unlock more.</Text>}
      {ranked.map(({ job, m }) => {
        const isLocked = locked.includes(job.id);
        return (
          <View key={job.id} style={s.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Text style={{ fontSize: 32, marginRight: 10 }}>{job.logo}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.h2}>{job.role}</Text>
                  <Text style={s.dim}>
                    {job.company} · {job.location}
                  </Text>
                </View>
              </View>
              <View style={[s.score, { borderColor: m.score >= 75 ? C.lime : m.score >= 55 ? C.warn : C.bad }]}>
                <Text style={s.scoreText}>{m.score}%</Text>
              </View>
            </View>
            <Text style={[s.text, { marginTop: 10 }]}>{job.blurb}</Text>
            <Text style={[s.dim, { marginTop: 4 }]}>
              {job.pay} · ✅ {job.perk}
            </Text>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Mini label="Skills" v={m.skillScore} />
              <Mini label="Culture" v={m.cultureScore} />
            </View>

            {m.strengths.length > 0 && (
              <Text style={[s.dim, { marginTop: 10 }]}>💪 {m.strengths.join(' · ')}</Text>
            )}
            {m.gaps.length > 0 && (
              <Pressable onPress={goGrind}>
                <Text style={[s.dim, { marginTop: 6, color: C.warn }]}>
                  🎯 Close the gap: {m.gaps.map((g) => `${g.skill} (L${Math.floor(g.have)} → L${g.need})`).join(', ')}. Tap to train.
                </Text>
              </Pressable>
            )}

            {isLocked ? (
              <View style={[s.btn, { backgroundColor: C.limeDark, borderColor: C.lime, borderWidth: 1 }]}>
                <Text style={{ color: C.lime, fontWeight: '800' }}>🔒 Locked in. The team sees your profile and fit.</Text>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <Pressable style={[s.btn, { flex: 1, backgroundColor: C.card, borderColor: C.line, borderWidth: 1 }]} onPress={() => onPass(job.id)}>
                  <Text style={{ color: C.dim, fontWeight: '700' }}>Pass</Text>
                </Pressable>
                <Pressable style={[s.btn, { flex: 2, backgroundColor: C.lime }]} onPress={() => onLock(job.id)}>
                  <Text style={{ color: '#0B0D10', fontWeight: '800' }}>Lock in</Text>
                </Pressable>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

function Mini({ label, v }: { label: string; v: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.dim}>
        {label} {v}%
      </Text>
      <View style={[s.barBg, { height: 6 }]}>
        <View style={[s.barFill, { width: `${v}%` }]} />
      </View>
    </View>
  );
}

function ProfileScreen({
  profile,
  level,
  setTrait,
}: {
  profile: Profile;
  level: number;
  setTrait: (t: Trait, v: number) => void;
}) {
  return (
    <View>
      <Text style={s.h1}>Your profile</Text>
      <Text style={s.dim}>Level {level} · Skills grow from daily reps, not self-claims.</Text>

      <Text style={[s.h2, { marginTop: 20 }]}>Verified skills</Text>
      {ALL_SKILLS.map((k) => (
        <View key={k} style={{ marginTop: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={s.text}>{k}</Text>
            <Text style={s.dim}>L{profile.skills[k].toFixed(1)} / 5</Text>
          </View>
          <View style={s.barBg}>
            <View style={[s.barFill, { width: `${(profile.skills[k] / 5) * 100}%` }]} />
          </View>
        </View>
      ))}

      <Text style={[s.h2, { marginTop: 24 }]}>How you like to work</Text>
      <Text style={s.dim}>This drives culture fit. Be honest, it gets you the right job.</Text>
      {ALL_TRAITS.map((t) => (
        <View key={t} style={{ marginTop: 14 }}>
          <Text style={s.text}>{t}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[s.dim, { fontSize: 11 }]}>{TRAIT_HINTS[t][0]}</Text>
            <Text style={[s.dim, { fontSize: 11 }]}>{TRAIT_HINTS[t][1]}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            {[1, 2, 3, 4, 5].map((v) => (
              <Pressable
                key={v}
                onPress={() => setTrait(t, v)}
                style={[s.dot, profile.traits[t] === v && { backgroundColor: C.lime, borderColor: C.lime }]}
              >
                <Text style={{ color: profile.traits[t] === v ? '#0B0D10' : C.dim, fontWeight: '700' }}>{v}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function TabBar({ tab, setTab, lockedCount }: { tab: Tab; setTab: (t: Tab) => void; lockedCount: number }) {
  const items: { id: Tab; icon: string; label: string }[] = [
    { id: 'grind', icon: '⚡', label: 'Grind' },
    { id: 'matches', icon: '🎯', label: lockedCount ? `Matches (${lockedCount})` : 'Matches' },
    { id: 'profile', icon: '👤', label: 'Profile' },
  ];
  return (
    <View style={s.tabbar}>
      {items.map((i) => (
        <Pressable key={i.id} style={s.tab} onPress={() => setTab(i.id)}>
          <Text style={{ fontSize: 20 }}>{i.icon}</Text>
          <Text style={{ color: tab === i.id ? C.lime : C.dim, fontSize: 12, fontWeight: '700' }}>{i.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, alignItems: 'center' },
  shell: { flex: 1, width: '100%', maxWidth: 520, backgroundColor: C.bg },
  header: { padding: 16, paddingTop: Platform.OS === 'android' ? 40 : 16, borderBottomWidth: 1, borderColor: C.line },
  logo: { color: C.text, fontSize: 24, fontWeight: '900' },
  pill: { backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: C.line },
  pillText: { color: C.text, fontWeight: '700' },
  body: { padding: 16, paddingBottom: 40 },
  h1: { color: C.text, fontSize: 26, fontWeight: '900', marginBottom: 4 },
  h2: { color: C.text, fontSize: 18, fontWeight: '800', marginTop: 6 },
  text: { color: C.text, fontSize: 15, lineHeight: 21 },
  dim: { color: C.dim, fontSize: 13, lineHeight: 18 },
  tag: { color: C.dim, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, marginTop: 16, borderWidth: 1, borderColor: C.line },
  code: { backgroundColor: '#0A0C0F', borderRadius: 10, padding: 12, marginVertical: 10 },
  codeText: { color: C.lime, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13 },
  option: { borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, marginTop: 8 },
  barBg: { height: 8, backgroundColor: C.line, borderRadius: 4, marginTop: 6, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: C.lime, borderRadius: 4 },
  score: { width: 56, height: 56, borderRadius: 28, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  scoreText: { color: C.text, fontWeight: '900' },
  btn: { borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  dot: { width: 44, height: 40, borderRadius: 10, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  tabbar: { flexDirection: 'row', borderTopWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingBottom: 6 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10 },
});
