import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, SafeAreaView, Text } from 'react-native';
import BusinessApp from './src/screens/Business';
import SeekerApp from './src/screens/Seeker';
import Welcome from './src/screens/Welcome';
import { StoreProvider, useStore } from './src/store';
import { C, CursorLight, glow, nativeDriver, s } from './src/ui';

function Router() {
  const { mode, seeker, myBiz } = useStore();
  if (mode === 'seeker' && seeker) return <SeekerApp />;
  if (mode === 'business' && myBiz) return <BusinessApp />;
  return <Welcome />;
}

/** Small pop-down notification for XP, streaks, replies. */
function Toast() {
  const { toast } = useStore();
  const anim = useRef(new Animated.Value(0)).current;
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    setText(toast.text);
    anim.stopAnimation();
    anim.setValue(0);
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, useNativeDriver: nativeDriver }),
      Animated.delay(1700),
      Animated.timing(anim, { toValue: 0, duration: 250, useNativeDriver: nativeDriver }),
    ]).start();
  }, [toast, anim]);

  if (!text) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 20,
        alignSelf: 'center',
        backgroundColor: C.lime,
        borderRadius: 999,
        paddingHorizontal: 20,
        paddingVertical: 11,
        opacity: anim,
        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
        ...glow(C.lime, 26, '88'),
      }}
    >
      <Text style={{ color: '#0B0D10', fontWeight: '900' }}>{text}</Text>
    </Animated.View>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <CursorLight />
        <Router />
        <Toast />
      </SafeAreaView>
    </StoreProvider>
  );
}
