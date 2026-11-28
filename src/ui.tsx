import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  PressableProps,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { isMuted, play, setMuted, Sfx } from './sfx';

export const C = {
  bg: '#0B0D10',
  panel: '#0F1216',
  card: '#14181D',
  card2: '#1A1F26',
  line: '#232A32',
  text: '#F2F5F7',
  dim: '#8A96A3',
  lime: '#C6FF3D',
  limeDark: '#1B2A05',
  warn: '#FFB020',
  bad: '#FF5C5C',
  ice: '#5CC8FF',
  iceDark: '#0A2433',
  fire: '#FF7A1A',
};

export const nativeDriver = Platform.OS !== 'web';
const isWeb = Platform.OS === 'web';

/** Style that only applies on the web (CSS-only things like gradients, blur, box-shadow strings). */
export const web = (st: object): object => (isWeb ? st : {});

/** Soft neon glow around an element. `a` is the hex alpha of the glow color. */
// Static glows are deliberately subtle (alpha halved); the strong glow comes on hover via <Press>.
const soften = (a: string) => Math.round(parseInt(a, 16) * 0.45).toString(16).padStart(2, '0');
export const glow = (color: string, r = 24, a = '66'): object =>
  isWeb
    ? { boxShadow: `0 0 ${Math.round(r * 0.8)}px ${color}${soften(a)}` }
    : { shadowColor: color, shadowOpacity: 0.3, shadowRadius: r / 3, shadowOffset: { width: 0, height: 0 } };

export const textGlow = (color: string, r = 16) => ({ textShadowColor: color + '88', textShadowRadius: Math.round(r * 0.6), textShadowOffset: { width: 0, height: 0 } });

/** Ambient background: faint colored light pools behind everything. */
export const AMBIENT = web({
  backgroundImage:
    'radial-gradient(900px 520px at 8% -8%, rgba(198,255,61,0.11), transparent 60%),' +
    'radial-gradient(800px 500px at 100% 0%, rgba(92,200,255,0.09), transparent 60%),' +
    'radial-gradient(900px 600px at 60% 115%, rgba(180,90,255,0.08), transparent 60%)',
});

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Drop-in Pressable with feel:
 *  - squishes on press (spring), lifts slightly on hover
 *  - mouse-following spotlight + glowing edge on hover (web)
 *  - plays a sound on press
 * Pass fx={false} for huge surfaces (e.g. a full-screen reel) that shouldn't squish.
 */
export function Press({
  style,
  children,
  onPress,
  onPressIn,
  onPressOut,
  fx = true,
  sound = 'tap',
  glowColor = C.lime,
  squish = 0.96,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  fx?: boolean;
  sound?: Sfx | null;
  glowColor?: string;
  squish?: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const hover = useRef(new Animated.Value(0)).current;
  const ref = useRef<any>(null);
  const flat = (StyleSheet.flatten(style) || {}) as ViewStyle;
  const radius = typeof flat.borderRadius === 'number' ? flat.borderRadius : 12;

  // Track the mouse inside the element as CSS variables for the spotlight gradient.
  useEffect(() => {
    if (!isWeb || !fx) return;
    const el = ref.current;
    if (!el || typeof el.addEventListener !== 'function') return;
    const move = (e: any) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    el.addEventListener('mousemove', move);
    return () => el.removeEventListener('mousemove', move);
  }, [fx]);

  const spring = (v: Animated.Value, to: number) =>
    Animated.spring(v, { toValue: to, useNativeDriver: nativeDriver, speed: 40, bounciness: to === 1 ? 14 : 0 }).start();

  return (
    <AnimatedPressable
      ref={ref}
      {...rest}
      onPress={(e) => {
        if (sound) play(sound);
        onPress?.(e);
      }}
      onPressIn={(e) => {
        if (fx) spring(scale, squish);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (fx) spring(scale, 1);
        onPressOut?.(e);
      }}
      onHoverIn={() => {
        if (!fx) return;
        Animated.timing(hover, { toValue: 1, duration: 160, useNativeDriver: nativeDriver }).start();
      }}
      onHoverOut={() => {
        if (!fx) return;
        Animated.timing(hover, { toValue: 0, duration: 260, useNativeDriver: nativeDriver }).start();
      }}
      style={[
        style,
        fx && {
          transform: [
            { scale },
            { translateY: hover.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) },
          ],
        },
      ]}
    >
      {fx && isWeb && (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: radius,
              opacity: hover,
              ...(web({
                backgroundImage: `radial-gradient(220px circle at var(--mx, 50%) var(--my, 50%), ${glowColor}26, transparent 70%)`,
                boxShadow: `inset 0 0 0 1px ${glowColor}55, 0 0 22px ${glowColor}2e, 0 8px 24px rgba(0,0,0,0.35)`,
              }) as object),
            },
          ]}
        />
      )}
      {children}
    </AnimatedPressable>
  );
}

/** Ring of particles that bursts outward once each time `trigger` changes. */
export function Burst({ trigger, color = C.lime, size = 30 }: { trigger: number; color?: string; size?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!trigger) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 650, useNativeDriver: nativeDriver }).start();
  }, [trigger, v]);
  if (!trigger) return null;
  const n = 10;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: size / 2, top: size / 2, width: 0, height: 0 }}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const dist = 26 + (i % 3) * 8;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              width: i % 2 ? 5 : 7,
              height: i % 2 ? 5 : 7,
              borderRadius: 4,
              backgroundColor: i % 3 === 0 ? '#fff' : color,
              opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * dist] }) },
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * dist] }) },
                { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1.2, 0.3] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

/** "+20 XP" that floats up and fades. */
export function FloatUp({ trigger, text, color = C.lime }: { trigger: number; text: string; color?: string }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!trigger) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 900, useNativeDriver: nativeDriver }).start();
  }, [trigger, v]);
  if (!trigger) return null;
  return (
    <Animated.Text
      pointerEvents="none"
      style={{
        position: 'absolute',
        right: 18,
        top: 10,
        color,
        fontWeight: '900',
        fontSize: 16,
        opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, -34] }) }],
        ...textGlow(color, 14),
      }}
    >
      {text}
    </Animated.Text>
  );
}

/** Full-page soft light that follows the mouse (web). Sits behind the glass cards. */
export function CursorLight() {
  const ref = useRef<any>(null);
  useEffect(() => {
    if (!isWeb) return;
    const doc = (globalThis as any).document;
    const el = ref.current;
    if (!doc || !el) return;
    const move = (e: any) => {
      el.style.setProperty('--cx', `${e.clientX}px`);
      el.style.setProperty('--cy', `${e.clientY}px`);
      el.style.opacity = '1';
    };
    const leave = () => (el.style.opacity = '0');
    doc.addEventListener('mousemove', move);
    doc.addEventListener('mouseleave', leave);
    return () => {
      doc.removeEventListener('mousemove', move);
      doc.removeEventListener('mouseleave', leave);
    };
  }, []);
  if (!isWeb) return null;
  return (
    <View
      ref={ref}
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        web({
          position: 'fixed',
          opacity: 0,
          transition: 'opacity 400ms',
          backgroundImage: 'radial-gradient(420px circle at var(--cx, 50%) var(--cy, 50%), rgba(198,255,61,0.07), transparent 70%)',
        }) as ViewStyle,
      ]}
    />
  );
}

const GLASS = web({ backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' });

/** Desktop = real website layout (sidebar, grids). Mobile = app layout (bottom tabs). */
export const useLayout = () => {
  const { width, height } = useWindowDimensions();
  return { isDesktop: width >= 900, width, height };
};

export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, ...AMBIENT },
  header: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.06)', ...GLASS, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topbar: { height: 64, paddingHorizontal: 32, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.06)', ...GLASS, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sidebar: { width: 252, backgroundColor: 'rgba(10,12,15,0.55)', borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.06)', ...GLASS, paddingVertical: 24, paddingHorizontal: 14 },
  navItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 12, borderRadius: 12, marginBottom: 4, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  navItemActive: { backgroundColor: 'rgba(198,255,61,0.08)', borderWidth: 1, borderColor: 'rgba(198,255,61,0.22)', ...glow(C.lime, 18, '22') },
  logo: { color: C.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  pill: { backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center' },
  pillText: { color: C.text, fontWeight: '700' },
  body: { padding: 16, paddingBottom: 48 },
  h1: { color: C.text, fontSize: 28, fontWeight: '900', marginBottom: 4, letterSpacing: -0.5 },
  h2: { color: C.text, fontSize: 18, fontWeight: '800', marginTop: 6 },
  section: { color: C.dim, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginTop: 28, marginBottom: 4 },
  text: { color: C.text, fontSize: 15, lineHeight: 21 },
  dim: { color: C.dim, fontSize: 13, lineHeight: 18 },
  tag: { color: C.dim, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  card: { backgroundColor: 'rgba(22,26,33,0.66)', borderRadius: 20, padding: 18, marginTop: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', ...GLASS, ...web({ boxShadow: '0 1px 0 rgba(255,255,255,0.04) inset, 0 10px 30px rgba(0,0,0,0.3)', transition: 'border-color 200ms' }) },
  option: { borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, marginTop: 8 },
  barBg: { height: 8, backgroundColor: C.line, borderRadius: 4, marginTop: 6, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: C.lime, borderRadius: 4 },
  score: { width: 58, height: 58, borderRadius: 29, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  scoreText: { color: C.text, fontWeight: '900' },
  btn: { borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', marginTop: 14 },
  dot: { width: 44, height: 40, borderRadius: 10, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  tabbar: { flexDirection: 'row', borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(10,12,15,0.8)', paddingBottom: 6, ...GLASS },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 9 },
  input: { backgroundColor: 'rgba(10,12,15,0.6)', borderColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderRadius: 12, color: C.text, padding: 12, fontSize: 15, marginTop: 8 },
  chip: { borderWidth: 1, borderColor: C.line, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  badge: { backgroundColor: C.lime, borderRadius: 10, minWidth: 20, height: 20, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
});

export function Bar({ pct, h = 8, color = C.lime }: { pct: number; h?: number; color?: string }) {
  return (
    <View style={[s.barBg, { height: h }]}>
      <View style={[s.barFill, { backgroundColor: color, width: `${Math.max(0, Math.min(100, pct))}%` }, pct > 0 && glow(color, 10, '99')]} />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Press onPress={onPress} style={[s.chip, active && [{ backgroundColor: C.lime, borderColor: C.lime }, glow(C.lime, 14, '55')]]}>
      <Text style={{ color: active ? '#0B0D10' : C.text, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </Press>
  );
}

export function Btn({
  label,
  onPress,
  kind = 'primary',
  flex,
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost';
  flex?: number;
  disabled?: boolean;
}) {
  return (
    <Press
      onPress={disabled ? undefined : onPress}
      style={[
        s.btn,
        kind === 'primary'
          ? [{ backgroundColor: C.lime }, !disabled && glow(C.lime, 22, '55')]
          : { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 },
        flex ? { flex } : null,
        disabled ? { opacity: 0.4 } : null,
      ]}
    >
      <Text style={{ color: kind === 'primary' ? '#0B0D10' : C.text, fontWeight: '800' }}>{label}</Text>
    </Press>
  );
}

export const scoreColor = (score: number) => (score >= 75 ? C.lime : score >= 55 ? C.warn : C.bad);

export function ScoreBadge({ score }: { score: number }) {
  return (
    <View style={[s.score, { borderColor: scoreColor(score), backgroundColor: 'rgba(0,0,0,0.25)' }, glow(scoreColor(score), 16, '55')]}>
      <Text style={[s.scoreText, textGlow(scoreColor(score), 10)]}>{score}%</Text>
    </View>
  );
}

export function Mini({ label, v }: { label: string; v: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.dim}>
        {label} {v}%
      </Text>
      <Bar pct={v} h={6} />
    </View>
  );
}

export function Badge({ n }: { n: number }) {
  return (
    <View style={s.badge}>
      <Text style={{ color: '#0B0D10', fontWeight: '900', fontSize: 11 }}>{n}</Text>
    </View>
  );
}

/** Lays children out in `cols` equal columns (1 = plain stack). */
export function Grid({ children, cols }: { children: React.ReactNode; cols: number }) {
  const items = React.Children.toArray(children);
  if (cols <= 1) return <>{items}</>;
  const w = `${100 / cols}%` as `${number}%`;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -8 }}>
      {items.map((c, i) => (
        <View key={i} style={{ width: w, paddingHorizontal: 8 }}>
          {c}
        </View>
      ))}
    </View>
  );
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <Text style={[s.logo, { fontSize: size }]}>
      Locked<Text style={[{ color: C.lime }, textGlow(C.lime, 18)]}>In</Text> 🔒
    </Text>
  );
}

export function SoundToggle() {
  const [m, setM] = React.useState(isMuted());
  return (
    <Press
      sound={null}
      onPress={() => {
        setMuted(!m);
        setM(!m);
        if (m) play('pop');
      }}
      style={s.pill}
    >
      <Text style={s.pillText}>{m ? '🔇' : '🔊'}</Text>
    </Press>
  );
}

export type NavItem<T extends string> = { id: T; icon: string; label: string; short?: string; badge?: number };

/**
 * Responsive app frame. Desktop: left sidebar + top bar + wide centered content.
 * Mobile: compact header + content + bottom tab bar.
 */
export function AppShell<T extends string>({
  nav,
  tab,
  setTab,
  onLogo,
  headerRight,
  sidebarFooter,
  fullBleed,
  children,
}: {
  nav: NavItem<T>[];
  tab: T;
  setTab: (t: T) => void;
  onLogo: () => void;
  headerRight?: React.ReactNode;
  sidebarFooter?: React.ReactNode;
  fullBleed?: boolean;
  children: React.ReactNode;
}) {
  const { isDesktop } = useLayout();
  const current = nav.find((n) => n.id === tab);

  const content = fullBleed ? (
    <View style={{ flex: 1 }}>{children}</View>
  ) : (
    <ScrollView contentContainerStyle={[s.body, isDesktop && { paddingHorizontal: 40, paddingTop: 32, paddingBottom: 64 }]}>
      <View style={{ width: '100%', maxWidth: 1120, alignSelf: 'center' }}>{children}</View>
    </ScrollView>
  );

  if (isDesktop) {
    return (
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={s.sidebar}>
          <Press onPress={onLogo} style={{ paddingHorizontal: 12, marginBottom: 28 }}>
            <Logo />
          </Press>
          {nav.map((n) => {
            const on = n.id === tab;
            return (
              <Press key={n.id} onPress={() => setTab(n.id)} style={[s.navItem, on && s.navItemActive]}>
                {on && <View style={[{ position: 'absolute', left: -1, top: 10, bottom: 10, width: 3, borderRadius: 2, backgroundColor: C.lime }, glow(C.lime, 10, 'cc')]} />}
                <Text style={{ fontSize: 18, width: 30 }}>{n.icon}</Text>
                <Text style={{ color: on ? C.text : C.dim, fontWeight: '700', fontSize: 15, flex: 1 }}>{n.label}</Text>
                {!!n.badge && <Badge n={n.badge} />}
              </Press>
            );
          })}
          <View style={{ flex: 1 }} />
          {sidebarFooter}
        </View>
        <View style={{ flex: 1 }}>
          <View style={s.topbar}>
            <Text style={{ color: C.dim, fontWeight: '700' }}>
              {current?.icon} {current?.label}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              {headerRight}
              <SoundToggle />
            </View>
          </View>
          {content}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={s.header}>
        <Press onPress={onLogo}>
          <Logo size={22} />
        </Press>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {headerRight}
          <SoundToggle />
        </View>
      </View>
      {content}
      <View style={s.tabbar}>
        {nav.map((n) => {
          const on = n.id === tab;
          return (
            <Press key={n.id} style={s.tab} onPress={() => setTab(n.id)}>
              <Text style={[{ fontSize: 20, opacity: on ? 1 : 0.6 }, on && textGlow(C.lime, 14)]}>{n.icon}</Text>
              <Text style={[{ color: on ? C.lime : C.dim, fontSize: 11, fontWeight: '700' }, on && textGlow(C.lime, 10)]}>{n.short ?? n.label}</Text>
              {!!n.badge && (
                <View style={{ position: 'absolute', top: 4, right: '22%' }}>
                  <Badge n={n.badge} />
                </View>
              )}
            </Press>
          );
        })}
      </View>
    </View>
  );
}
