import React, { useEffect, useRef, useState } from 'react';
import { Animated, Text, TextInput, View } from 'react-native';
import { currentStage, HORIZONS, Horizon, PATHS, stageProgress } from '../career';
import { fieldOf, Skill } from '../data';
import { useStore } from '../store';
import { Bar, C, glow, Grid, nativeDriver, s, textGlow, useLayout, Press } from '../ui';

export default function Career({ goToday }: { goToday: () => void }) {
  const { seeker, setTarget, toggleCheck, addGoal, toggleGoal, removeGoal } = useStore();
  const { isDesktop } = useLayout();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: nativeDriver }),
        Animated.timing(pulse, { toValue: 0, duration: 1100, useNativeDriver: nativeDriver }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  if (!seeker) return null;
  const f = fieldOf(seeker.field);
  const path = PATHS[seeker.field];
  const at = currentStage(path, seeker.skills);
  const target = Math.max(seeker.target, at);
  const goal = path[target];
  const goalPct = Math.round(stageProgress(goal, seeker.skills) * 100);
  const milestonesDone = path.reduce((n, st, si) => n + st.milestones.filter((_, mi) => seeker.checks.includes(`${si}:${mi}`)).length, 0);
  const milestonesTotal = path.reduce((n, st) => n + st.milestones.length, 0);

  // Skills that stand between you and your north star, biggest gap first.
  const gaps = (Object.entries(goal.skills) as [Skill, number][])
    .map(([k, need]) => ({ k, need, have: seeker.skills[k] ?? 0 }))
    .filter((g) => g.have < g.need)
    .sort((a, b) => b.need - b.have - (a.need - a.have));

  const hero = (
    <View style={[s.card, { marginTop: 0, padding: 24, borderColor: 'rgba(198,255,61,0.35)', overflow: 'hidden' }, glow(C.lime, 40, '22')]}>
      <Text style={{ position: 'absolute', right: -10, top: -20, fontSize: 180, opacity: 0.06 }}>🧭</Text>
      <Text style={[s.tag, { color: C.lime }]}>Your north star</Text>
      <Text style={[{ color: C.text, fontSize: isDesktop ? 38 : 30, fontWeight: '900', letterSpacing: -1, marginTop: 6 }, textGlow(C.lime, 22)]}>
        {goal.title}
      </Text>
      <Text style={s.dim}>
        {f.emoji} {f.name} · {goal.years} · {goal.pay}
      </Text>

      <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: isDesktop ? 28 : 14, marginTop: 20 }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={s.text}>Skills ready</Text>
            <Text style={[s.text, { color: C.lime, fontWeight: '900' }]}>{goalPct}%</Text>
          </View>
          <Bar pct={goalPct} h={10} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={s.text}>Milestones</Text>
            <Text style={[s.text, { color: C.ice, fontWeight: '900' }]}>
              {milestonesDone}/{milestonesTotal}
            </Text>
          </View>
          <Bar pct={(milestonesDone / milestonesTotal) * 100} h={10} color={C.ice} />
        </View>
      </View>

      {gaps.length > 0 ? (
        <Press onPress={goToday}>
          <Text style={[s.dim, { marginTop: 16 }]}>
            Your daily grind is closing these gaps:{' '}
            <Text style={{ color: C.warn, fontWeight: '700' }}>{gaps.map((g) => `${g.k} L${Math.floor(g.have)}→L${g.need}`).join(' · ')}</Text>
            <Text style={{ color: C.lime }}>  Go to Today →</Text>
          </Text>
        </Press>
      ) : (
        <Text style={[s.dim, { marginTop: 16, color: C.lime }]}>Skill requirements met. Finish the milestones and go get it.</Text>
      )}
    </View>
  );

  const timeline = (
    <View>
      <Text style={s.section}>Your path</Text>
      {path.map((st, si) => {
        const done = si < at;
        const here = si === at;
        const isGoal = si === target;
        const color = done ? C.lime : here ? C.lime : isGoal ? C.ice : C.dim;
        const pct = Math.round(stageProgress(st, seeker.skills) * 100);
        return (
          <View key={st.title} style={{ flexDirection: 'row' }}>
            {/* rail */}
            <View style={{ width: 34, alignItems: 'center' }}>
              <View style={{ width: 2, height: 24, backgroundColor: si === 0 ? 'transparent' : done || here ? C.lime : 'rgba(255,255,255,0.1)' }} />
              <View style={{ width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}>
                {here && (
                  <Animated.View
                    style={[
                      { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: C.lime },
                      { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] }) }] },
                    ]}
                  />
                )}
                <View
                  style={[
                    { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: color, backgroundColor: done ? C.lime : here ? C.lime : C.bg },
                    (done || here || isGoal) && glow(color, 14, '99'),
                  ]}
                />
              </View>
              <View style={{ flex: 1, width: 2, backgroundColor: si === path.length - 1 ? 'transparent' : done ? C.lime : 'rgba(255,255,255,0.1)' }} />
            </View>

            {/* stage card */}
            <View style={[s.card, { flex: 1, marginTop: 12, opacity: done ? 0.75 : 1 }, here && { borderColor: 'rgba(198,255,61,0.4)' }, isGoal && !here && { borderColor: 'rgba(92,200,255,0.4)' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={[s.h2, { marginTop: 0, flexShrink: 1 }]}>{st.title}</Text>
                {done && <Pill text="✓ Done" color={C.lime} />}
                {here && <Pill text="● You are here" color={C.lime} />}
                {isGoal && <Pill text="🧭 North star" color={C.ice} />}
              </View>
              <Text style={s.dim}>
                {st.years} · {st.pay}
              </Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
                {(Object.entries(st.skills) as [Skill, number][]).map(([k, need]) => {
                  const ok = (seeker.skills[k] ?? 0) >= need;
                  return (
                    <View key={k} style={{ backgroundColor: ok ? 'rgba(198,255,61,0.1)' : 'rgba(255,255,255,0.05)', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4 }}>
                      <Text style={{ color: ok ? C.lime : C.dim, fontSize: 12, fontWeight: '700' }}>
                        {ok ? '✓' : '○'} {k} L{need}
                      </Text>
                    </View>
                  );
                })}
              </View>
              {!done && !here && <Bar pct={pct} h={5} color={isGoal ? C.ice : C.dim} />}

              <View style={{ marginTop: 12 }}>
                {st.milestones.map((ms, mi) => {
                  const id = `${si}:${mi}`;
                  const ticked = seeker.checks.includes(id);
                  return (
                    <Press key={id} sound={null} squish={0.98} glowColor={C.ice} onPress={() => toggleCheck(id)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 10 }}>
                      <View
                        style={[
                          { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: ticked ? C.ice : 'rgba(255,255,255,0.25)', backgroundColor: ticked ? C.ice : 'transparent', alignItems: 'center', justifyContent: 'center' },
                          ticked && glow(C.ice, 10, '88'),
                        ]}
                      >
                        {ticked && <Text style={{ color: '#0B0D10', fontSize: 12, fontWeight: '900' }}>✓</Text>}
                      </View>
                      <Text style={[s.text, { fontSize: 14, flex: 1 }, ticked && { color: C.dim, textDecorationLine: 'line-through' }]}>{ms}</Text>
                    </Press>
                  );
                })}
              </View>

              {si > at && !isGoal && (
                <Press onPress={() => setTarget(si)} style={{ marginTop: 8 }}>
                  <Text style={{ color: C.ice, fontWeight: '800', fontSize: 13 }}>🧭 Make this my north star</Text>
                </Press>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );

  const goals = (
    <View>
      <Text style={s.section}>Long-term goals</Text>
      {HORIZONS.map((h) => (
        <GoalColumn
          key={h.id}
          horizon={h.id}
          label={h.label}
          emoji={h.emoji}
          goals={seeker.goals.filter((g) => g.horizon === h.id)}
          onAdd={(text) => addGoal(h.id, text)}
          onToggle={toggleGoal}
          onRemove={removeGoal}
        />
      ))}
    </View>
  );

  return (
    <View>
      <Text style={s.h1}>Career</Text>
      <Text style={[s.dim, { marginBottom: 16 }]}>The big picture. Daily tasks build skills, skills unlock stages, stages get you to your north star.</Text>
      {hero}
      {isDesktop ? (
        <View style={{ flexDirection: 'row', gap: 28, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.4 }}>{timeline}</View>
          <View style={{ flex: 1 }}>{goals}</View>
        </View>
      ) : (
        <>
          {timeline}
          {goals}
        </>
      )}
    </View>
  );
}

function Pill({ text, color }: { text: string; color: string }) {
  return (
    <View style={[{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: color + '66', backgroundColor: color + '14' }, glow(color, 10, '33')]}>
      <Text style={{ color, fontSize: 11, fontWeight: '800' }}>{text}</Text>
    </View>
  );
}

function GoalColumn({
  label,
  emoji,
  goals,
  onAdd,
  onToggle,
  onRemove,
}: {
  horizon: Horizon;
  label: string;
  emoji: string;
  goals: { id: string; text: string; done: boolean }[];
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const [text, setText] = useState('');
  const submit = () => {
    if (!text.trim()) return;
    onAdd(text.trim());
    setText('');
  };
  const done = goals.filter((g) => g.done).length;
  return (
    <View style={s.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[s.h2, { marginTop: 0 }]}>
          {emoji} {label}
        </Text>
        <Text style={s.dim}>
          {done}/{goals.length}
        </Text>
      </View>
      {goals.map((g) => (
        <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 }}>
          <Press sound={null} onPress={() => onToggle(g.id)} style={{ borderRadius: 11 }}>
            <View
              style={[
                { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: g.done ? C.lime : 'rgba(255,255,255,0.25)', backgroundColor: g.done ? C.lime : 'transparent', alignItems: 'center', justifyContent: 'center' },
                g.done && glow(C.lime, 10, '88'),
              ]}
            >
              {g.done && <Text style={{ color: '#0B0D10', fontSize: 12, fontWeight: '900' }}>✓</Text>}
            </View>
          </Press>
          <Text style={[s.text, { flex: 1, fontSize: 14 }, g.done && { color: C.dim, textDecorationLine: 'line-through' }]}>{g.text}</Text>
          <Press onPress={() => onRemove(g.id)} hitSlop={8}>
            <Text style={{ color: C.dim, fontSize: 16 }}>×</Text>
          </Press>
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
        <TextInput
          style={[s.input, { flex: 1, marginTop: 0, paddingVertical: 9 }]}
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          placeholder="Add a goal…"
          placeholderTextColor={C.dim}
        />
        <Press onPress={submit} style={[{ width: 42, borderRadius: 12, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }, glow(C.lime, 12, '55')]}>
          <Text style={{ color: '#0B0D10', fontWeight: '900', fontSize: 20 }}>+</Text>
        </Press>
      </View>
    </View>
  );
}
