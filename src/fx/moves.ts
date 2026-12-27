/** Ways a key (or a buddy) can move. Each runs on shared channels, so nothing re-renders. */
import { useState } from 'react';
import { Animated, Easing } from 'react-native';
import { Press, native } from './bus';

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
const turn = (r: () => number) => (r() < 0.5 ? -1 : 1);

export const MOVES: Record<string, Move> = {
  press: (c) => seq(go(c.s, 0.93, 60), back(c.s, 1, 5, 200)),
  pop: (c, r) => seq(go(c.s, 1.3 + r() * 0.35, 90), back(c.s, 1, 3)),
  squash: (c) => all(seq(go(c.sy, 0.55, 80), back(c.sy, 1, 3)), seq(go(c.sx, 1.25, 80), back(c.sx, 1, 3))),
  stretch: (c) => all(seq(go(c.sy, 1.5, 100), back(c.sy, 1, 3)), seq(go(c.sx, 0.7, 100), back(c.sx, 1, 3)), seq(go(c.y, -12, 100), back(c.y, 0, 3))),
  shake: (c) => jerk(c.x, [-7, 7, -6, 6, -3, 3, 0], 38),
  swing: (c, r) => { const d = turn(r); return jerk(c.r, [18 * d, -15 * d, 11 * d, -7 * d, 3 * d, 0], 75); },
  jelly: (c) => all(jerk(c.sx, [1.3, 0.78, 1.16, 0.92, 1.04, 1], 70), jerk(c.sy, [0.75, 1.25, 0.88, 1.08, 0.97, 1], 70)),
  spin: (c, r) => seq(go(c.r, 360 * turn(r) * (1 + Math.floor(r() * 2)), 420 + r() * 220, Easing.out(Easing.back(1.4))), go(c.r, 0, 0)),
  flipX: (c, r) => seq(go(c.rx, 360 * turn(r), 460, Easing.out(Easing.back(1.3))), go(c.rx, 0, 0)),
  flipY: (c, r) => seq(go(c.ry, 360 * turn(r), 460, Easing.out(Easing.back(1.3))), go(c.ry, 0, 0)),
  coin: (c, r) => all(seq(go(c.y, -46 - r() * 22, 230), go(c.y, 0, 230, Easing.in(Easing.cubic)), jerk(c.y, [-7, 0], 60)), seq(go(c.rx, 1080, 460, Easing.linear), go(c.rx, 0, 0))),
  launch: (c, r) => seq(go(c.sy, 0.7, 80), all(go(c.sy, 1, 60), go(c.y, -58 - r() * 30, 200)), all(back(c.y, 0, 4, 90))),
  hop: (c) => jerk(c.y, [-20, 0, -12, 0, -5, 0], 75),
  tornado: (c, r) => all(seq(go(c.r, 720 * turn(r), 620, Easing.inOut(Easing.cubic)), go(c.r, 0, 0)), seq(go(c.s, 0.3, 310), back(c.s, 1, 4))),
  blink: (c) => seq(go(c.s, 0.02, 110, Easing.in(Easing.cubic)), Animated.delay(70), back(c.s, 1, 3, 170)),
  dash: (c, r) => { const d = turn(r); return seq(go(c.x, 34 * d, 90), go(c.x, -20 * d, 120), back(c.x, 0, 4)); },
  glitch: (c, r) => all(jerk(c.x, [r() * 16 - 8, r() * 16 - 8, r() * 12 - 6, 0], 45), jerk(c.sx, [1.25, 0.8, 1.1, 1], 45), jerk(c.o, [0.3, 1, 0.5, 1], 45)),
  topple: (c, r) => seq(go(c.r, 82 * turn(r), 260, Easing.in(Easing.bounce)), Animated.delay(120), back(c.r, 0, 5)),
  pancake: (c) => seq(go(c.sy, 0.12, 120), Animated.delay(130), back(c.sy, 1, 3, 180)),
  heartbeat: (c) => jerk(c.s, [1.2, 0.95, 1.28, 1], 85),
  peek: (c) => seq(all(go(c.s, 1.75, 150), go(c.y, -26, 150)), Animated.delay(60), all(back(c.s, 1, 5), back(c.y, 0, 5))),
  wander: (c, r) => { const a = r() * 6.28, b = a + 2.1, d = 24; return seq(all(go(c.x, Math.cos(a) * d, 110), go(c.y, Math.sin(a) * d, 110)), all(go(c.x, Math.cos(b) * d, 130), go(c.y, Math.sin(b) * d, 130)), all(back(c.x, 0), back(c.y, 0))); },
};
export const moveNames = {
  calm: ['press'],
  wild: Object.keys(MOVES).filter((k) => k !== 'press'),
  big: ['pop', 'spin', 'flipY', 'coin', 'launch', 'hop', 'jelly', 'heartbeat', 'swing'],
};

/** Where a key sits relative to the one that started it, in rough pixels. */
export type Seat = { dx: number; dy: number; d: number; gx: number; gy: number; self: boolean };
type BoardMove = (c: Channels, s: Seat, r: () => number) => Anim;
const later = (ms: number, a: Anim) => seq(Animated.delay(ms), a);

export const BOARD: Record<string, BoardMove> = {
  ripple: (c, s) => later(s.d * 0.9, all(seq(go(c.y, -15, 100), back(c.y, 0, 4)), seq(go(c.s, 1.12, 100), back(c.s, 1, 4)))),
  scatter: (c, s) => { const k = Math.min(38, 2600 / (s.d + 40)); return all(seq(go(c.x, (s.dx / (s.d || 1)) * k, 140), back(c.x, 0, 4, 80)), seq(go(c.y, (s.dy / (s.d || 1)) * k, 140), back(c.y, 0, 4, 80))); },
  blackhole: (c, s) => all(seq(go(c.x, -s.dx * 0.55, 300, Easing.in(Easing.cubic)), back(c.x, 0, 5, 90)), seq(go(c.y, -s.dy * 0.55, 300, Easing.in(Easing.cubic)), back(c.y, 0, 5, 90)), seq(go(c.s, s.self ? 1.3 : 0.35, 300, Easing.in(Easing.cubic)), back(c.s, 1, 5, 90))),
  domino: (c, s) => later(s.gx * 330 + s.gy * 22, seq(go(c.ry, 180, 170), go(c.ry, 360, 190), go(c.ry, 0, 0))),
  avalanche: (c, s, r) => later(r() * 160, all(seq(go(c.y, 60 + r() * 60, 280, Easing.in(Easing.cubic)), back(c.y, 0, 6, 70)), seq(go(c.r, (r() - 0.5) * 130, 280), back(c.r, 0, 6, 70)))),
  shiver: (c, _s, r) => all(jerk(c.x, [4, -4, 5, -5, 3, -3, 0].map((v) => v * (r() + 0.4)), 38), jerk(c.r, [3, -3, 4, -4, 2, 0].map((v) => v * (r() + 0.4)), 42)),
  mexican: (c, s) => later(s.gx * 420, seq(go(c.y, -26, 130), back(c.y, 0, 5, 130))),
  shrink: (c, s) => later(s.d * 0.7, seq(go(c.s, 0, 150, Easing.in(Easing.cubic)), Animated.delay(60), back(c.s, 1, 4))),
  whirl: (c, s, r) => later(s.d * 0.6, seq(go(c.r, 360 * (r() < 0.5 ? 1 : -1), 480, Easing.out(Easing.cubic)), go(c.r, 0, 0))),
  tilt: (c, s) => all(seq(go(c.ry, s.dx > 0 ? 38 : -38, 160), back(c.ry, 0, 4)), seq(go(c.rx, s.dy > 0 ? -32 : 32, 160), back(c.rx, 0, 4))),
  drumroll: (c, s) => later(((s.gy * 5 + Math.round(s.gx * 5)) % 4) * 60, jerk(c.y, [-9, 0, -9, 0, -6, 0], 65)),
  zipper: (c, s) => { const d = s.gy % 2 ? 1 : -1; return seq(go(c.x, 70 * d, 190, Easing.in(Easing.cubic)), back(c.x, 0, 5, 80)); },
};
export const seatOf = (p: Press, gx: number, gy: number, width: number): Seat => { const dx = (gx - p.gx) * width, dy = (gy - p.gy) * 48; return { dx, dy, d: Math.hypot(dx, dy), gx, gy, self: Math.abs(dx) < 4 && Math.abs(dy) < 4 }; };
