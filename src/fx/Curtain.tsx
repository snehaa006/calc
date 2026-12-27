/** Covers the screen while the look changes underneath, a different way each time. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { native } from './bus';
import { ORDER, dealer } from './forge';
import { dealStore, take } from '../state/deal';
import { stream } from '../look/genes';
import { Theme } from '../look/theme';
import { loadFace } from '../look/useFace';
import { Buddy } from '../look/Buddy';

type Style = { grid: [number, number]; order: number; cover: number; exit: number; seed: number };
const GRIDS: [number, number][] = [[5, 8], [1, 10], [8, 1], [3, 5], [6, 6], [2, 7], [1, 1]];
const COVERS = 7;
export const CURTAINS_MADE = { families: COVERS, variations: GRIDS.length * ORDER.length * 2 };
/** Curtain number `n`: how the screen is cut up, who moves first, and how each tile covers. */
export function makeCurtain(n: number, seed: number): Style {
  let v = Math.floor(n / COVERS);
  const grid = GRIDS[v % GRIDS.length]; v = Math.floor(v / GRIDS.length);
  return { cover: n % COVERS, grid, order: v % ORDER.length, exit: Math.floor(v / ORDER.length) % 2, seed };
}

/** Follows `want`, but only after its lettering has loaded and the curtain is down. */
export function useCurtain(want: Theme, quietly: () => boolean, w: number, h: number): { theme: Theme; curtain: React.ReactNode } {
  const [theme, setTheme] = useState(want);
  const [play, setPlay] = useState<{ to: Theme; style: Style; key: number } | null>(null);
  const [clock] = useState(() => new Animated.Value(0));
  const shown = useRef(want), quiet = useRef(quietly), lift = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { quiet.current = quietly; });
  useEffect(() => {
    if (want === shown.current) return;
    // Behind a performance nobody can see the change, so there is nothing to cover.
    const plain = quiet.current();
    let on = true;
    loadFace(want).then(() => {
      if (!on) return;
      shown.current = want;
      if (plain) { setTheme(want); return; }
      clearTimeout(lift.current);
      clock.setValue(0);
      setPlay({ to: want, style: makeCurtain(dealer(CURTAINS_MADE, dealStore.get().salt + 4)(take('curtain')), Date.now()), key: Date.now() });
      const run = (toValue: number) => Animated.timing(clock, { toValue, duration: 360, easing: Easing.inOut(Easing.cubic), useNativeDriver: native });
      run(1).start(({ finished }) => { if (!finished) return; setTheme(want); lift.current = setTimeout(() => run(2).start(({ finished: f }) => { if (f) setPlay(null); }), 160); });
    });
    return () => { on = false; };
  }, [want, clock]);
  return { theme, curtain: play && <Curtain key={play.key} t={play.to} style={play.style} clock={clock} w={w} h={h} /> };
}

function Curtain({ t, style, clock, w, h }: { t: Theme; style: Style; clock: Animated.Value; w: number; h: number }) {
  const colors = [t.body, t.keys.op.face, t.keys.go.face, t.lcd, t.keys.wipe.face];
  const on = (a: number, b: number, c: number, wait: number) => { const from = wait * 0.55, to = from + 0.44, back = style.exit ? 1 + from : 1.55 - from; return clock.interpolate({ inputRange: [0, from + 0.0001, to, back + 0.0002, back + 0.445, 2.001], outputRange: [a, a, b, b, c, c] }); };
  const [tiles] = useState(() => {
    const [cols, rows] = style.grid, r = stream(style.seed), from = { x: r() * w, y: r() * h }, tw = w / cols, th = h / rows, reach = 460 / Math.hypot(w, h), odd = Math.floor(r() * 5);
    return Array.from({ length: cols * rows }, (_, i) => {
      const c = i % cols, q = Math.floor(i / cols), dx = ((c + 0.5) * tw - from.x) * reach, dy = ((q + 0.5) * th - from.y) * reach;
      const wait = Math.min(1, Math.max(0, ORDER[style.order]({ dx, dy, d: Math.hypot(dx, dy), gx: (c + 0.5) / cols, gy: (q / rows) * 8, self: false, w }, r)));
      return { left: c * tw, top: q * th, width: tw + 1, height: th + 1, wait, color: colors[(c * 2 + q * 3 + odd) % 5], side: (c + q) % 2 ? 1 : -1 };
    });
  });
  const spin = (wait: number, side: number) => clock.interpolate({ inputRange: [0, wait * 0.55 + 0.0001, wait * 0.55 + 0.44, 2.001], outputRange: [`${side * 180}deg`, `${side * 180}deg`, '0deg', '0deg'] });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 40, overflow: 'hidden' }]}>
      {tiles.map(({ wait, color, side, ...box }, i) => {
        const k = style.cover, transform = k === 0 ? [{ scale: on(0.001, 1, 0.001, wait) }] : k === 1 ? [{ translateY: on(-h - 10, 0, h + 10, wait) }] : k === 2 ? [{ translateX: on(side * (w + 10), 0, -side * (w + 10), wait) }] : k === 3 ? [{ scaleX: on(0.001, 1, 0.001, wait) }] : k === 4 ? [{ rotate: spin(wait, side) }, { scale: on(0.001, 1, 0.001, wait) }] : k === 5 ? [{ scaleY: on(0.001, 1, 0.001, wait) }] : [{ scale: on(1.7, 1, 1.7, wait) }];
        return <Animated.View key={i} style={{ position: 'absolute', ...box, backgroundColor: color, opacity: k === 6 ? on(0, 1, 0, wait) : 1, transform }} />;
      })}
      <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', opacity: on(0, 1, 0, 0.9), transform: [{ scale: on(0.2, 1, 2.4, 0.9) }] }]}><Buddy kind={t.buddy} t={t} size={150} still /></Animated.View>
    </View>
  );
}
