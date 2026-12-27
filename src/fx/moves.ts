/** Moves things about on shared animation channels, so nothing re-renders. */
import { useState } from 'react';
import { Animated, Easing } from 'react-native';
import { Press, native } from './bus';
import { Motion, Seat, makeMove, moveCount } from './forge';

const REST = { x: 0, y: 0, r: 0, rx: 0, ry: 0, s: 1, sx: 1, sy: 1, o: 1 };
type Name = keyof typeof REST;
export type Channels = Record<Name, Animated.Value> & { reset: () => void; style: object };
type Anim = Animated.CompositeAnimation;

export function useChannels(): Channels {
  const [ch] = useState(() => {
    const v = Object.fromEntries((Object.keys(REST) as Name[]).map((k) => [k, new Animated.Value(REST[k])])) as Record<Name, Animated.Value>;
    const deg = (a: Animated.Value) => a.interpolate({ inputRange: [-3600, 3600], outputRange: ['-3600deg', '3600deg'] });
    return {
      ...v,
      reset: () => { (Object.keys(REST) as Name[]).forEach((k) => { v[k].stopAnimation(); v[k].setValue(REST[k]); }); },
      style: { opacity: v.o, transform: [{ perspective: 500 }, { translateX: v.x }, { translateY: v.y }, { rotateX: deg(v.rx) }, { rotateY: deg(v.ry) }, { rotate: deg(v.r) }, { scale: v.s }, { scaleX: v.sx }, { scaleY: v.sy }] },
    };
  });
  return ch;
}

const go = (v: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.cubic)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: native });
const back = (v: Animated.Value, toValue: number, friction = 4, tension = 140) => Animated.spring(v, { toValue, friction, tension, useNativeDriver: native });
const seq = (...a: Anim[]) => Animated.sequence(a);
const all = (...a: Anim[]) => Animated.parallel(a, { stopTogether: false });
const jerk = (v: Animated.Value, xs: number[], ms: number) => seq(...xs.map((x) => go(v, x, ms, Easing.linear)));

type Move = (c: Channels, r: () => number) => Anim;

/** The plain ones: a calm press, and two ways to look sorry. Everything else is made to order. */
export const MOVES: Record<'press' | 'shake' | 'pancake', Move> = {
  press: (c) => seq(go(c.s, 0.93, 60), back(c.s, 1, 5, 200)),
  shake: (c) => jerk(c.x, [-7, 7, -6, 6, -3, 3, 0], 38),
  pancake: (c) => seq(go(c.sy, 0.12, 120), Animated.delay(130), back(c.sy, 1, 3, 180)),
};

/** Play a made-to-order motion on a key's channels. */
export function play(c: Channels, m: Motion, delay = 0): Anim {
  // The easing carries the whole path. Phones finish exactly on `toValue`, so that sits a hair from rest.
  const hair = 0.001;
  return all(...(Object.keys({ ...m.at(0.21), ...m.at(0.79) }) as Name[]).map((k) => Animated.timing(c[k], {
    toValue: REST[k] + hair, duration: m.ms, delay, useNativeDriver: native, easing: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : ((m.at(t)[k] ?? REST[k]) - REST[k]) / hair),
  })));
}
/** Any made-to-order move, for things that don't need to keep count. */
export const anyMove = (r: () => number, time = 1): Motion => makeMove(Math.floor(r() * moveCount), r, time);

export const seatOf = (p: Press, gx: number, gy: number, width: number): Seat => { const dx = (gx - p.gx) * width, dy = (gy - p.gy) * 48; return { dx, dy, d: Math.hypot(dx, dy), gx, gy, self: Math.abs(dx) < 4 && Math.abs(dy) < 4, w: width }; };
