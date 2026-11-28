import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  ScrollViewInstance,
  Text,
  View,
} from 'react-native';
import { MarketJob, searchMarket } from '../adzuna';
import { play } from '../sfx';

/** Open a link in a new tab on the web (Linking on phones). */
function openUrl(url: string) {
  if (!url.startsWith('http')) return;
  const w = onWebGlobal ? (globalThis as any).open?.(url, '_blank', 'noopener,noreferrer') : null;
  if (!w) Linking.openURL(url);
}
const onWebGlobal = Platform.OS === 'web';
import { fieldOf } from '../data';
import { inferReq, matchRole, MatchResult } from '../match';
import { useStore } from '../store';
import { C, glow, nativeDriver, s, scoreColor, textGlow, useLayout, web, Press } from '../ui';

// Each "reel" gets its own dark tint, like a video thumbnail.
const BGS = ['#15230A', '#071E2C', '#21102A', '#2A1907', '#07251E', '#2A0B14', '#101B33'];

const onWeb = Platform.OS === 'web';
// Native uses pagingEnabled; the web needs CSS scroll-snap to feel like Reels/Shorts.
const snapContainer = (onWeb ? { scrollSnapType: 'y mandatory' } : {}) as object;
const snapPage = (onWeb ? { scrollSnapAlign: 'start', scrollSnapStop: 'always', userSelect: 'none' } : {}) as object;


export default function Doomscroll({ goGrind, goToday }: { goGrind: () => void; goToday: () => void }) {
  const { seeker, saved, toggleSave, notify } = useStore();
  const { isDesktop } = useLayout();
  const field = seeker!.field;

  const [jobs, setJobs] = useState<MarketJob[]>([]);
  const [source, setSource] = useState('');
  const [live, setLive] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [h, setH] = useState(0);
  const [idx, setIdx] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  // Paging state lives in a ref so rapid scroll events can't double-fetch.
  const feedState = useRef({ page: 0, cursor: null as string | null, loading: false, loop: 0 });

  const loadMore = useCallback(async () => {
    const st = feedState.current;
    if (st.loading) return;
    st.loading = true;
    let r = await searchMarket(field, st.page + 1, st.cursor);
    if (r.jobs.length === 0) {
      // Ran out of new listings: loop back to the start so the feed never ends.
      st.loop++;
      st.page = 0;
      st.cursor = null;
      r = await searchMarket(field, 1, null);
      r = { ...r, jobs: r.jobs.map((j) => ({ ...j, id: `${j.id}@${st.loop}` })) };
    }
    st.page++;
    st.cursor = r.nextCursor;
    setSource(r.source);
    setLive(r.live);
    setJobs((prev) => {
      const seen = new Set(prev.map((x) => x.id));
      return [...prev, ...r.jobs.filter((x) => !seen.has(x.id))];
    });
    st.loading = false;
  }, [field]);

  useEffect(() => {
    feedState.current = { page: 0, cursor: null, loading: false, loop: 0 };
    setJobs([]);
    setIdx(0);
    loadMore();
  }, [field, loadMore]);

  const items = useMemo(
    () =>
      jobs
        .filter((j) => !skipped.includes(j.id))
        .map((job) => ({ job, m: matchRole(seeker!, inferReq(`${job.title} ${job.description}`), null) })),
    [jobs, skipped, seeker]
  );
  const total = items.length + 1; // + the "loading more" reel at the end

  // Keep a few posts buffered ahead of wherever you are.
  useEffect(() => {
    if (items.length && idx >= items.length - 4) loadMore();
  }, [idx, items.length, loadMore]);

  const go = useCallback(
    (i: number) => {
      const n = Math.max(0, Math.min(total - 1, i));
      ref.current?.scrollTo({ y: n * h, animated: true });
      if (n !== idx) play('swipe');
      setIdx(n);
    },
    [total, h, idx]
  );

  // Desktop: arrow keys / J K like YouTube Shorts.
  useEffect(() => {
    const doc = onWeb ? (globalThis as { document?: { addEventListener: Function; removeEventListener: Function } }).document : undefined;
    if (!doc) return;
    const onKey = (e: { key: string; preventDefault: () => void }) => {
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        go(idx + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        go(idx - 1);
      }
    };
    doc.addEventListener('keydown', onKey);
    return () => doc.removeEventListener('keydown', onKey);
  }, [go, idx]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!h) return;
    const i = Math.round(e.nativeEvent.contentOffset.y / h);
    if (i !== idx) {
      setIdx(i);
      play('swipe');
    }
  };

  const feed = (
    <View style={{ flex: 1, backgroundColor: '#000' }} onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))}>
      {h > 0 && items.length === 0 && (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={C.lime} />
          <Text style={[s.dim, { marginTop: 10 }]}>Finding real jobs…</Text>
        </View>
      )}
      {h > 0 && items.length > 0 && (
        <ScrollView
          ref={ref}
          pagingEnabled
          snapToInterval={h}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={[{ flex: 1 }, snapContainer]}
        >
          {items.map(({ job, m }, i) => (
            <Reel
              key={job.id}
              job={job}
              m={m}
              h={h}
              i={i}
              total={items.length}
              live={live}
              compactTop={!isDesktop}
              saved={saved.some((x) => x.id === job.id)}
              onSave={() => toggleSave(job)}
              onSkip={() => {
                setSkipped((x) => [...x, job.id]);
                notify('👎 Fewer like this');
              }}
              onTrain={goGrind}
            />
          ))}
          <View style={[{ height: h, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: C.bg }, snapPage]}>
            <ActivityIndicator color={C.lime} />
            <Text style={[s.dim, { marginTop: 12 }]}>Loading more jobs…</Text>
            <Press onPress={goToday} style={[s.btn, { borderWidth: 1, borderColor: C.line, paddingHorizontal: 22 }]}>
              <Text style={{ color: C.text, fontWeight: '800' }}>Or go do today's grind 🌱</Text>
            </Press>
          </View>
        </ScrollView>
      )}
    </View>
  );

  if (!isDesktop) return feed;

  // Desktop: just the player, centered like YouTube Shorts, with arrows beside it.
  return (
    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'stretch', padding: 24, gap: 24 }}>
      <View style={[{ width: 460, borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }, glow(C.lime, 40, '18')]}>
        {feed}
      </View>
      <View style={{ justifyContent: 'center', gap: 14, width: 64, alignItems: 'center' }}>
        <ArrowBtn label="▲" disabled={idx <= 0} onPress={() => go(idx - 1)} />
        <Text style={[s.dim, { fontWeight: '800' }]}>#{Math.min(idx + 1, items.length || 1)}</Text>
        <ArrowBtn label="▼" disabled={idx >= total - 1} onPress={() => go(idx + 1)} />
        <Text style={[s.dim, { fontSize: 10, textAlign: 'center', marginTop: 8 }]}>↑ ↓ keys</Text>
        <Text style={[s.dim, { fontSize: 10, textAlign: 'center', marginTop: 4, color: live ? C.lime : C.warn }]}>{live ? `● ${source}` : '● sample'}</Text>
      </View>
    </View>
  );
}

function ArrowBtn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Press
      onPress={disabled ? undefined : onPress}
      style={{
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(198,255,61,0.3)',
        ...(glow(C.lime, 16, '33') as object),
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.3 : 1,
      }}
    >
      <Text style={{ color: C.text, fontSize: 20 }}>{label}</Text>
    </Press>
  );
}

function Reel({
  job,
  m,
  h,
  i,
  total,
  live,
  saved,
  onSave,
  onSkip,
  onTrain,
}: {
  job: MarketJob;
  m: MatchResult;
  h: number;
  i: number;
  total: number;
  live: boolean;
  compactTop?: boolean;
  saved: boolean;
  onSave: () => void;
  onSkip: () => void;
  onTrain: () => void;
}) {
  const heart = useRef(new Animated.Value(0)).current;
  const lastTap = useRef(0);
  const f = fieldOf(job.field);
  const tint = BGS[i % BGS.length];
  const fit = scoreColor(m.score);
  const short = h < 660;

  const burst = () => {
    heart.setValue(0);
    Animated.sequence([
      Animated.spring(heart, { toValue: 1, useNativeDriver: nativeDriver }),
      Animated.timing(heart, { toValue: 0, duration: 350, delay: 450, useNativeDriver: nativeDriver }),
    ]).start();
  };
  const onTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 320) {
      if (!saved) onSave();
      burst();
    }
    lastTap.current = now;
  };
  const open = () => openUrl(job.url);

  return (
    <Press
      onPress={onTap}
      fx={false}
      sound={null}
      style={[
        { height: h, backgroundColor: tint, overflow: 'hidden' },
        web({ backgroundImage: `radial-gradient(120% 70% at 85% 0%, ${tint} 0%, transparent 60%), linear-gradient(180deg, ${tint} 0%, #06080B 78%)` }),
        snapPage,
      ]}
    >
      <Text style={{ position: 'absolute', top: h * 0.04, right: -36, fontSize: 220, opacity: 0.06 }}>{f.emoji}</Text>

      <View style={{ flex: 1, padding: 22, paddingRight: 80, justifyContent: 'flex-end' }}>
        {/* top: company + small fit chip */}
        <View style={{ position: 'absolute', top: 18, left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={[{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)' }]}>
            <Text style={{ color: C.text, fontSize: 18, fontWeight: '900' }}>{job.company.charAt(0)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.text, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>
              {job.company}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }} numberOfLines={1}>
              📍 {job.location}
            </Text>
          </View>
          <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: fit + '88', backgroundColor: 'rgba(0,0,0,0.35)' }, glow(fit, 14, '44')]}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: fit }} />
            <Text style={{ color: C.text, fontWeight: '800', fontSize: 12 }}>{m.score}% fit</Text>
          </View>
        </View>

        {/* the post itself: description first */}
        <Text style={{ color: 'rgba(255,255,255,0.55)', fontWeight: '800', fontSize: 11, letterSpacing: 1.5 }}>
          {live ? `● REAL JOB · VIA ${(job.via || 'web').toUpperCase()}` : `${f.emoji} SAMPLE LISTING`}
        </Text>
        <Text style={[{ color: C.text, fontSize: short ? 26 : 32, fontWeight: '900', lineHeight: short ? 30 : 37, marginTop: 6, letterSpacing: -0.5 }, textGlow('rgba(255,255,255,0.25)', 18)]}>
          {job.title}
        </Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          <View style={[{ backgroundColor: C.lime, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }, glow(C.lime, 12, '55')]}>
            <Text style={{ color: '#0B0D10', fontWeight: '900', fontSize: 13 }}>{job.pay}</Text>
          </View>
        </View>

        <View style={{ marginTop: 16, paddingLeft: 12, borderLeftWidth: 2, borderColor: 'rgba(255,255,255,0.18)' }}>
          <Text style={{ color: 'rgba(255,255,255,0.5)', fontWeight: '800', fontSize: 11, letterSpacing: 1.2, marginBottom: 6 }}>ABOUT THE ROLE</Text>
          <Text style={{ color: 'rgba(255,255,255,0.93)', fontSize: short ? 15 : 17, lineHeight: short ? 22 : 26 }} numberOfLines={short ? 5 : 8}>
            {job.description}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
          {m.strengths.map((x) => (
            <View key={x} style={{ backgroundColor: 'rgba(198,255,61,0.12)', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: C.lime, fontWeight: '700', fontSize: 11 }}>✓ {x.replace(/ \(L\d\)/, '')}</Text>
            </View>
          ))}
          {m.gaps.map((g) => (
            <View key={g.skill} style={{ backgroundColor: 'rgba(255,176,32,0.12)', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: C.warn, fontWeight: '700', fontSize: 11 }}>△ {g.skill}</Text>
            </View>
          ))}
        </View>

        <Press onPress={open} sound="send" squish={0.97} glowColor="#ffffff" style={[{ marginTop: 16, backgroundColor: '#fff', borderRadius: 14, paddingVertical: 13, alignItems: 'center', marginRight: -58 }, glow('#ffffff', 20, '33')]}>
          <Text style={{ color: '#0B0D10', fontWeight: '900' }}>{live ? `Apply on ${job.via || 'site'} ↗` : 'Find this job on Adzuna ↗'}</Text>
        </Press>
        {i === 0 && <Text style={{ color: 'rgba(255,255,255,0.45)', textAlign: 'center', marginTop: 10, fontWeight: '700', marginRight: -58 }}>Swipe up for more ↑</Text>}
      </View>

      <View style={{ position: 'absolute', right: 12, bottom: i === 0 ? 120 : 96, gap: 16, alignItems: 'center' }}>
        <RailBtn icon={saved ? '❤️' : '🤍'} label={saved ? 'Saved' : 'Save'} lit={saved} silent onPress={() => (saved ? onSave() : (onSave(), burst()))} />
        <RailBtn icon="🎯" label="Train" onPress={onTrain} />
        <RailBtn icon="↗️" label="Open" onPress={open} />
        <RailBtn icon="👎" label="Skip" onPress={onSkip} />
      </View>

      <Animated.Text
        pointerEvents="none"
        style={{
          position: 'absolute',
          alignSelf: 'center',
          top: h / 2 - 90,
          fontSize: 120,
          opacity: heart,
          transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.1] }) }],
          ...textGlow('#ff3b6b', 40),
        }}
      >
        ❤️
      </Animated.Text>
    </Press>
  );
}

function RailBtn({ icon, label, onPress, lit, silent }: { icon: string; label: string; onPress: () => void; lit?: boolean; silent?: boolean }) {
  return (
    <Press onPress={onPress} sound={silent ? null : 'tap'} squish={0.85} glowColor={lit ? '#ff3b6b' : C.lime} style={{ alignItems: 'center', borderRadius: 25 }}>
      <View
        style={[
          {
            width: 50,
            height: 50,
            borderRadius: 25,
            backgroundColor: 'rgba(0,0,0,0.35)',
            borderWidth: 1,
            borderColor: lit ? '#ff3b6b' : 'rgba(255,255,255,0.12)',
            alignItems: 'center',
            justifyContent: 'center',
          },
          lit && glow('#ff3b6b', 18, '88'),
          web({ backdropFilter: 'blur(8px)' }),
        ]}
      >
        <Text style={{ fontSize: 22 }}>{icon}</Text>
      </View>
      <Text style={{ color: C.text, fontSize: 11, fontWeight: '800', marginTop: 4 }}>{label}</Text>
    </Press>
  );
}
