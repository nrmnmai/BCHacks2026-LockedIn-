import React, { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { useStore } from '../store';
import { computeStreak, dateOf, FRIENDS, MILESTONES, nextRank, rankFor, RANKS, todayNum, weekdayLetter } from '../streak';
import { Bar, C, glow, Grid, nativeDriver, s, textGlow, useLayout, Press } from '../ui';

export default function StreakScreen({ goToday, embedded }: { goToday: () => void; embedded?: boolean }) {
  const { seeker } = useStore();
  const { isDesktop } = useLayout();
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.1, duration: 900, useNativeDriver: nativeDriver }),
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: nativeDriver }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  if (!seeker) return null;
  const today = todayNum();
  const st = computeStreak(seeker.activeDays, seeker.frozenDays, today);
  const rank = rankFor(st.current);
  const next = nextRank(st.current);
  const active = new Set(seeker.activeDays);
  const frozen = new Set(seeker.frozenDays);
  const week = Array.from({ length: 7 }, (_, i) => today - 6 + i);
  const nextMilestone = MILESTONES.find((m) => m.days > st.current);

  const hero = (
    <View style={[s.card, { marginTop: 0, padding: 24, borderColor: st.doneToday ? 'rgba(255,122,26,0.55)' : 'rgba(255,255,255,0.07)', overflow: 'hidden' }, st.doneToday && glow(C.fire, 40, '33')]}>
      <Text style={{ position: 'absolute', right: -20, top: -30, fontSize: 200, opacity: 0.06 }}>🔥</Text>
      <View style={{ flexDirection: isDesktop ? 'row' : 'column', alignItems: 'center', gap: 24 }}>
        <View style={{ alignItems: 'center', minWidth: 180 }}>
          <Animated.Text style={{ fontSize: 84, transform: [{ scale: st.doneToday ? pulse : 1 }], opacity: st.doneToday ? 1 : 0.45 }}>
            🔥
          </Animated.Text>
          <Text style={[{ color: C.text, fontSize: 64, fontWeight: '900', lineHeight: 70 }, textGlow(C.fire, 26)]}>{st.current}</Text>
          <Text style={[s.dim, { fontWeight: '800', letterSpacing: 1 }]}>DAY STREAK</Text>
        </View>
        <View style={{ flex: 1, alignSelf: 'stretch' }}>
          <Text style={[s.h2, { color: st.doneToday ? C.fire : st.atRisk ? C.warn : C.text, marginTop: 0 }]}>
            {st.doneToday
              ? 'Streak secured for today 🔒'
              : st.atRisk
              ? `Your ${st.current}-day streak ends at midnight`
              : 'Start a new streak today'}
          </Text>
          <Text style={[s.dim, { marginTop: 4 }]}>
            {st.doneToday ? 'Come back tomorrow to keep it going.' : 'Tick one task on Today to keep the fire lit.'}
          </Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }}>
            {week.map((d) => {
              const on = active.has(d);
              const ice = frozen.has(d);
              const isToday = d === today;
              return (
                <View key={d} style={{ alignItems: 'center', gap: 6 }}>
                  <Text style={[s.dim, { fontWeight: '800', color: isToday ? C.text : C.dim }]}>{weekdayLetter(d)}</Text>
                  <View
                    style={[
                      {
                        width: 38,
                        height: 38,
                        borderRadius: 19,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: on ? C.fire : ice ? C.iceDark : C.card2,
                        borderWidth: isToday ? 2 : 1,
                        borderColor: isToday ? C.text : ice ? C.ice : C.line,
                      },
                      on ? glow(C.fire, 14, '88') : ice ? glow(C.ice, 12, '66') : null,
                    ]}
                  >
                    <Text style={{ fontSize: 15 }}>{on ? '🔥' : ice ? '❄️' : ''}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          {!st.doneToday && (
            <Press onPress={goToday} style={[s.btn, { backgroundColor: C.fire }]}>
              <Text style={{ color: '#0B0D10', fontWeight: '900' }}>Keep it alive: go to Today →</Text>
            </Press>
          )}
        </View>
      </View>
    </View>
  );

  const rankCard = (
    <View style={s.card}>
      <Text style={s.tag}>Streak rank</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 12 }}>
        <Text style={{ fontSize: 40 }}>{rank.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[s.h2, { color: rank.color, marginTop: 0 }]}>{rank.name}</Text>
          <Text style={s.dim}>{next ? `${next.min - st.current} days to ${next.emoji} ${next.name}` : 'Max rank. Legendary.'}</Text>
        </View>
      </View>
      {next && <Bar pct={((st.current - rank.min) / (next.min - rank.min)) * 100} color={rank.color} h={10} />}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 }}>
        {RANKS.map((r) => (
          <View key={r.name} style={{ alignItems: 'center', opacity: st.current >= r.min ? 1 : 0.3 }}>
            <Text style={{ fontSize: 20 }}>{r.emoji}</Text>
            <Text style={[s.dim, { fontSize: 10 }]}>{r.min}d</Text>
          </View>
        ))}
      </View>
    </View>
  );

  const freezeCard = (
    <View style={[s.card, { borderColor: C.iceDark }]}>
      <Text style={s.tag}>Streak freezes</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: i < seeker.freezes ? C.iceDark : C.card2,
              borderWidth: 1,
              borderColor: i < seeker.freezes ? C.ice : C.line,
            }}
          >
            <Text style={{ fontSize: 24, opacity: i < seeker.freezes ? 1 : 0.2 }}>❄️</Text>
          </View>
        ))}
      </View>
      <Text style={[s.dim, { marginTop: 10 }]}>
        A freeze protects your streak automatically if you miss a day. Earn one every 7-day streak, hold up to 3.
      </Text>
    </View>
  );

  const xpWeek = week.map((d) => seeker.xpByDay[d] ?? 0);
  const maxXp = Math.max(60, ...xpWeek);
  const xpCard = (
    <View style={s.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.tag}>XP this week</Text>
        <Text style={[s.tag, { color: C.lime }]}>{xpWeek.reduce((a, b) => a + b, 0)} XP</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8, marginTop: 14 }}>
        {week.map((d, i) => (
          <View key={d} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            {xpWeek[i] > 0 && <Text style={[s.dim, { fontSize: 10 }]}>{xpWeek[i]}</Text>}
            <View
              style={{
                width: '100%',
                height: `${Math.max(4, (xpWeek[i] / maxXp) * 85)}%`,
                borderRadius: 6,
                backgroundColor: d === today ? C.lime : xpWeek[i] ? '#6E8F23' : C.line,
              }}
            />
            <Text style={[s.dim, { fontSize: 11, marginTop: 4, color: d === today ? C.text : C.dim }]}>{weekdayLetter(d)}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  const milestones = (
    <View style={s.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.tag}>Milestones</Text>
        <Text style={s.dim}>Best streak: {st.longest} days</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
        {MILESTONES.map((m) => {
          const got = st.longest >= m.days;
          return (
            <View
              key={m.days}
              style={{
                width: 84,
                paddingVertical: 12,
                borderRadius: 14,
                alignItems: 'center',
                backgroundColor: got ? C.limeDark : C.card2,
                borderWidth: 1,
                borderColor: got ? C.lime : C.line,
              }}
            >
              <Text style={{ fontSize: 28, opacity: got ? 1 : 0.25 }}>{got ? m.emoji : '🔒'}</Text>
              <Text style={{ color: got ? C.text : C.dim, fontWeight: '800', fontSize: 12, marginTop: 4 }}>{m.days} days</Text>
              <Text style={[s.dim, { fontSize: 10 }]}>{m.name}</Text>
            </View>
          );
        })}
      </View>
      {nextMilestone && (
        <Text style={[s.dim, { marginTop: 12 }]}>
          Next: {nextMilestone.emoji} {nextMilestone.name} in {nextMilestone.days - st.current} days
        </Text>
      )}
    </View>
  );

  const board = [...FRIENDS.map((f) => ({ ...f, me: false })), { name: `${seeker.name} (you)`, emoji: '⭐', streak: st.current, me: true }].sort(
    (a, b) => b.streak - a.streak
  );
  const leaderboard = (
    <View style={s.card}>
      <Text style={s.tag}>Friends leaderboard · demo</Text>
      {board.map((f, i) => (
        <View
          key={f.name}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: 10,
            paddingHorizontal: 10,
            marginTop: 6,
            borderRadius: 12,
            backgroundColor: f.me ? C.limeDark : 'transparent',
          }}
        >
          <Text style={{ color: i < 3 ? C.lime : C.dim, fontWeight: '900', width: 28 }}>#{i + 1}</Text>
          <Text style={{ fontSize: 20, marginRight: 10 }}>{f.emoji}</Text>
          <Text style={[s.text, { flex: 1, fontWeight: f.me ? '800' : '500' }]}>{f.name}</Text>
          <Text style={{ color: C.fire, fontWeight: '900' }}>🔥 {f.streak}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <View>
      {!embedded && <Text style={s.h1}>Streak</Text>}
      {!embedded && <Text style={[s.dim, { marginBottom: 16 }]}>Show up a little every day. Consistency beats cramming before interviews.</Text>}
      {hero}
      <Grid cols={isDesktop ? 2 : 1}>
        <View>
          {rankCard}
          <Calendar today={today} active={active} frozen={frozen} />
          {freezeCard}
        </View>
        <View>
          {xpCard}
          {milestones}
          {leaderboard}
        </View>
      </Grid>
    </View>
  );
}

function Calendar({ today, active, frozen }: { today: number; active: Set<number>; frozen: Set<number> }) {
  const t = dateOf(today);
  const y = t.getUTCFullYear();
  const mo = t.getUTCMonth();
  const first = Date.UTC(y, mo, 1) / 86400000;
  const days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  const lead = (dateOf(first).getUTCDay() + 6) % 7; // weeks start Monday
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => first + i)];
  const count = cells.filter((d) => d !== null && active.has(d)).length;
  const month = t.toLocaleString('en', { month: 'long', timeZone: 'UTC' });

  return (
    <View style={s.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.tag}>
          {month} {y}
        </Text>
        <Text style={s.dim}>{count} active days</Text>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={i} style={[s.dim, { width: `${100 / 7}%` as `${number}%`, textAlign: 'center', fontWeight: '800' }]}>
            {d}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
        {cells.map((d, i) => {
          const on = d !== null && active.has(d);
          const ice = d !== null && frozen.has(d);
          const future = d !== null && d > today;
          return (
            <View key={i} style={{ width: `${100 / 7}%` as `${number}%`, aspectRatio: 1, padding: 3 }}>
              {d !== null && (
                <View
                  style={{
                    flex: 1,
                    borderRadius: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? C.fire : ice ? C.iceDark : C.card2,
                    borderWidth: d === today ? 2 : 0,
                    borderColor: C.text,
                    opacity: future ? 0.35 : 1,
                  }}
                >
                  <Text style={{ color: on ? '#0B0D10' : C.dim, fontWeight: '800', fontSize: 12 }}>
                    {ice ? '❄️' : dateOf(d).getUTCDate()}
                  </Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
