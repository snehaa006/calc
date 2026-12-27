/** Covers the screen while the look changes underneath, a different way each time. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { native } from './bus';
import { deck } from './director';
import { Theme } from '../look/theme';
import { loadFace } from '../look/useFace';
import { Buddy } from '../look/Buddy';

const STYLES = ['iris', 'blinds', 'tiles', 'swipe', 'curtain'] as const;
const next = deck(STYLES);

/** Follows `want`, but only after its lettering has loaded and the curtain is down. */
export function useCurtain(want: Theme, calm: boolean, w: number, h: number): { theme: Theme; curtain: React.ReactNode } {
  const [theme, setTheme] = useState(want);
  const [play, setPlay] = useState<{ to: Theme; style: (typeof STYLES)[number]; key: number } | null>(null);
  const [clock] = useState(() => new Animated.Value(0));
  const shown = useRef(want);
  useEffect(() => {
    if (want === shown.current) return;
    let on = true;
    loadFace(want).then(() => {
      if (!on) return;
      shown.current = want;
      if (calm) { setTheme(want); return; }
      clock.setValue(0);
      setPlay({ to: want, style: next(), key: Date.now() });
      const run = (toValue: number) => Animated.timing(clock, { toValue, duration: 330, easing: Easing.inOut(Easing.cubic), useNativeDriver: native });
      run(1).start(({ finished }) => { if (!finished) return; setTheme(want); setTimeout(() => run(2).start(({ finished: f }) => { if (f) setPlay(null); }), 160); });
    });
    return () => { on = false; };
  }, [want, calm, clock]);
  return { theme, curtain: play && <Curtain key={play.key} t={play.to} style={play.style} clock={clock} w={w} h={h} /> };
}

function Curtain({ t, style, clock, w, h }: { t: Theme; style: (typeof STYLES)[number]; clock: Animated.Value; w: number; h: number }) {
  const colors = [t.body, t.keys.op.face, t.keys.go.face, t.lcd], at = (a: number, b: number, c: number, from = 0, to = 1) => clock.interpolate({ inputRange: [0, from + 0.0001, to, 2 - to, 2 - from - 0.0001, 2], outputRange: [a, a, b, b, c, c] });
  const D = Math.hypot(w, h);
  let inner: React.ReactNode;
  if (style === 'iris') inner = colors.slice(0, 3).reverse().map((c, i) => <Animated.View key={i} style={{ position: 'absolute', left: w / 2 - D / 2, top: h / 2 - D / 2, width: D, height: D, borderRadius: D / 2, backgroundColor: c, transform: [{ scale: at(0.001, 1.05, 0.001, i * 0.18) }] }} />);
  else if (style === 'swipe') inner = colors.slice(0, 3).reverse().map((c, i) => <Animated.View key={i} style={[StyleSheet.absoluteFill, { backgroundColor: c, transform: [{ translateX: at(-w * 1.05, 0, w * 1.05, i * 0.18) }] }]} />);
  else if (style === 'curtain') inner = [0, 1].map((i) => <Animated.View key={i} style={{ position: 'absolute', top: 0, bottom: 0, width: w / 2 + 1, left: i ? w / 2 : 0, backgroundColor: colors[i], transform: [{ translateX: at(i ? w : -w, 0, i ? w : -w) }] }} />);
  else if (style === 'blinds') inner = Array.from({ length: 9 }, (_, i) => <Animated.View key={i} style={{ position: 'absolute', left: 0, right: 0, top: (h / 9) * i, height: h / 9 + 1, backgroundColor: colors[i % 2 ? 1 : 0], transform: [{ scaleY: at(0.001, 1, 0.001, (i / 9) * 0.5) }] }} />);
  else inner = Array.from({ length: 40 }, (_, i) => { const c = i % 5, r = Math.floor(i / 5); return <Animated.View key={i} style={{ position: 'absolute', left: (w / 5) * c, top: (h / 8) * r, width: w / 5 + 1, height: h / 8 + 1, backgroundColor: colors[(c * 2 + r * 3) % 4], transform: [{ scale: at(0.001, 1, 0.001, ((c + r) / 12) * 0.55) }] }} />; });
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 40, overflow: 'hidden' }]}>
      {inner}
      <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', opacity: at(0, 1, 0, 0.5), transform: [{ scale: at(0.2, 1, 2.4, 0.5) }] }]}><Buddy kind={t.buddy} t={t} size={150} still /></Animated.View>
    </View>
  );
}
