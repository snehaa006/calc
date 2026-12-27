/**
 * Animations made to order. Each one is a number that picks one part from every list below, so a
 * few dozen parts make thousands of different animations. Nothing here touches the screen: a motion
 * is only "where is it at time t", which is easy to test and cheap to play.
 */
import { stream } from '../look/genes';
import type { Burst, Frame, Piece } from './bursts';

export type Pose = { x?: number; y?: number; r?: number; rx?: number; ry?: number; s?: number; sx?: number; sy?: number; o?: number };
export type Motion = { ms: number; at: (t: number) => Pose };
/** Where a key sits relative to the one that started it, in rough pixels; `w` is the keypad's width. */
export type Seat = { dx: number; dy: number; d: number; gx: number; gy: number; self: boolean; w: number };
type Rnd = () => number;

const TAU = Math.PI * 2;
const hump = (t: number) => Math.sin(Math.PI * t);
const damp = (t: number, waves: number) => Math.sin(t * waves * Math.PI) * (1 - t);
const out = (t: number) => 1 - (1 - t) ** 3;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
/** Pass through evenly spaced values: smoothly, or in straight lines. */
const through = (t: number, v: number[], soft = true) => { const p = Math.min(0.99999, Math.max(0, t)) * (v.length - 1), i = Math.floor(p), k = p - i; return v[i] + (v[i + 1] - v[i]) * (soft ? (1 - Math.cos(k * Math.PI)) / 2 : k); };
const bounce = (t: number) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) { t -= 1.5 / d; return n * t * t + 0.75; } if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + 0.9375; } t -= 2.625 / d; return n * t * t + 0.984375; };

/* ───────── One key ───────── */

type Luck = { d: number; a: number; b: number; /** Random harmonics: a curve nobody drew. */ h: number[] };
const wild = (h: number[], at: number, t: number) => h[at] * Math.sin(TAU * t) + h[at + 1] * Math.sin(2 * TAU * t + h[at + 2] * 3) + h[at + 3] * Math.sin(3 * TAU * t + h[at + 4] * 3) + h[at + 5];
const luckOf = (r: Rnd): Luck => ({ d: r() < 0.5 ? -1 : 1, a: r(), b: r(), h: Array.from({ length: 12 }, () => r() * 2 - 1) });
const TRAVEL: ((t: number, l: Luck) => [number, number])[] = [
  (t) => [0, -Math.abs(Math.sin(t * 3 * Math.PI)) * 34 * (1 - t)],
  (t, l) => [0, through(t, [0, -66 - 20 * l.a, -80 - 20 * l.a, -40, 7, 0])],
  (t) => [0, through(t, [0, 46, 38, -10, 0])],
  (t, l) => [l.d * through(t, [0, 46, -26, 10, 0]), 0],
  (t, l) => [l.d * 26 * Math.sin(TAU * t), 26 * (Math.cos(TAU * t) - 1)],
  (t, l) => [l.d * 34 * Math.sin(TAU * t), 18 * Math.sin(2 * TAU * t)],
  (t, l) => [l.d * through(t, [0, 22, -22, 22, -22, 0], false), -through(t, [0, 14, 28, 42, 20, 0], false)],
  (t, l) => [l.d * through(t, [0, 36, 36, 0, 0], false), through(t, [0, 0, -36, -36, 0], false)],
  (t, l) => [l.d * 44 * hump(t) * Math.sin(t * 2 * TAU), -44 * hump(t) * Math.cos(t * 2 * TAU)],
  (t, l) => [l.d * through(t, [0, -26, -30, 64, 20, -8, 0]), through(t, [0, 8, 10, -14, -4, 2, 0])],
  (t) => [Math.sin(t * 44) * 8 * (1 - t) * Math.min(1, t * 20), Math.cos(t * 38) * 4 * (1 - t) * Math.min(1, t * 20)],
  (t, l) => [l.d * 42 * Math.sin(3 * Math.PI * t) * hump(t), -36 * Math.sin(2 * Math.PI * t) * hump(t)],
  (t, l) => [l.d * 15 * Math.sin(t * 2 * TAU) * hump(t), -56 * hump(t)],
  (t, l) => [l.d * through(t, [0, 14, 14, 28, 28, 42, 42, 0], false), through(t, [0, 0, -16, -16, -32, -32, -48, 0], false)],
  (t, l) => [l.d * through(t, [0, 28 + 20 * l.a, -34, 26, 0], false), through(t, [0, -30, -34 - 24 * l.b, 14, 0], false)],
  (t, l) => { const k = 38 * through(t, [0, 1, 1, 1, 0]); return [Math.cos(l.a * TAU) * k, Math.sin(l.a * TAU) * k]; },
  // These two are never the same twice: loops and scribbles made up on the spot.
  (t, l) => [34 * hump(t) * wild(l.h, 0, t), 34 * hump(t) * wild(l.h, 6, t)],
  (t, l) => [l.d * through(t, [0, 60 * l.h[0], 60 * l.h[1], 60 * l.h[2], 60 * l.h[3], 0], false), through(t, [0, 60 * l.h[4], 60 * l.h[5], 60 * l.h[6], 60 * l.h[7], 0], l.a < 0.5)],
];
const TURN: ((t: number, l: Luck) => Pose)[] = [
  () => ({}),
  (t, l) => ({ r: l.d * 360 * out(t) }),
  (t, l) => ({ r: l.d * 720 * ease(t) }),
  (t, l) => ({ rx: l.d * 360 * ease(t) }),
  (t, l) => ({ ry: l.d * 360 * ease(t) }),
  (t, l) => ({ r: l.d * 28 * damp(t, 6) }),
  (t, l) => ({ rx: 360 * ease(t), ry: l.d * 360 * ease(t) }),
  (t, l) => ({ r: l.d * through(t, [0, 84, 84, 84, -10, 0]) }),
  (t, l) => ({ ry: l.d * through(t, [0, 50, -40, 20, 0]), rx: through(t, [0, -30, 24, -10, 0]) }),
  (t) => ({ rx: 1080 * t }),
  (t, l) => { const q = Math.min(3.999, t * 4), k = Math.floor(q); return { r: l.d * 90 * (k + ease(q - k)) }; },
];
const SIZE: ((t: number) => Pose)[] = [
  () => ({}),
  (t) => ({ s: 1 + through(t, [0, 0.45, 0.2, -0.08, 0.04, 0]) }),
  (t) => ({ sy: 1 + through(t, [0, -0.5, 0.25, -0.1, 0]), sx: 1 + through(t, [0, 0.3, -0.15, 0.06, 0]) }),
  (t) => ({ sy: 1 + through(t, [0, 0.55, -0.2, 0.08, 0]), sx: 1 + through(t, [0, -0.32, 0.18, -0.06, 0]) }),
  (t) => ({ sx: 1 + 0.32 * damp(t, 7), sy: 1 - 0.3 * damp(t, 7) }),
  (t) => ({ s: through(t, [1, 0.02, 0.02, 1.2, 1]) }),
  (t) => ({ s: 1 + through(t, [0, 0.3, 0.6, 0.95, -0.2, 0]) }),
  (t) => ({ sy: through(t, [1, 0.1, 0.1, 0.1, 1.25, 1]) }),
  (t) => ({ s: 1 + 0.26 * Math.abs(Math.sin(3 * Math.PI * t)) * (1 - t * 0.5) }),
  (t) => ({ o: through(t, [1, 0.15, 0.2, 1]), s: through(t, [1, 1.3, 1.5, 1]) }),
  (t) => ({ sx: through(t, [1, 0.08, 1.1, 0.08, 1]) }),
];
/** The same steps to a different beat. */
const BEAT: { ms: number; warp: (t: number) => number; amp?: (t: number) => number }[] = [
  { ms: 1, warp: (t) => t },
  { ms: 1.05, warp: (t) => 1 - (1 - t) ** 1.9 },
  { ms: 1.1, warp: (t) => t ** 1.7 },
  { ms: 1.5, warp: (t) => (t < 0.55 ? t / 0.55 : (t - 0.55) / 0.45), amp: (t) => (t < 0.55 ? 1 : 0.5) },
  { ms: 1.2, warp: (t) => Math.floor(t * 9) / 9 },
];

/**
 * There is no last animation. Numbers past the end of a list play two animations joined into one,
 * then three, and so on, with partners picked by the number itself.
 */
const partners = (n: number, count: number) => { const r = stream(`+${n}`); return Array.from({ length: Math.min(3, Math.floor(n / count)) }, () => Math.floor(r() * count)); };

export const MOVES_MADE = { families: TRAVEL.length, variations: TURN.length * SIZE.length * BEAT.length };
export const moveCount = MOVES_MADE.families * MOVES_MADE.variations;

/** Key animation number `n`. `time` and `power` come from the look's own rhythm. */
export function makeMove(n: number, r: Rnd, time = 1, power = 1): Motion {
  // Now and then two join up early, just to keep you guessing.
  const chain = [n % moveCount, ...partners(n, moveCount), ...(r() < 0.15 ? [Math.floor(r() * moveCount)] : [])].map((k) => single(k, r, time, power));
  if (chain.length === 1) return chain[0];
  return { ms: Math.round(chain.reduce((s, m) => s + m.ms, 0) * 0.72), at: (t) => { const p = Math.min(0.99999, Math.max(0, t)) * chain.length, i = Math.floor(p); return { x: 0, y: 0, r: 0, rx: 0, ry: 0, s: 1, sx: 1, sy: 1, o: 1, ...chain[i].at(p - i) }; } };
}
function single(n: number, r: Rnd, time: number, power: number): Motion {
  const travel = TRAVEL[n % TRAVEL.length]; let v = Math.floor(n / TRAVEL.length);
  const turn = TURN[v % TURN.length]; v = Math.floor(v / TURN.length);
  const size = SIZE[v % SIZE.length], beat = BEAT[Math.floor(v / SIZE.length) % BEAT.length];
  const luck = luckOf(r);
  return {
    ms: Math.round((520 + 40 * (n % 5)) * beat.ms * time),
    at: (t) => {
      const q = Math.min(1, Math.max(0, beat.warp(t))), k = (beat.amp?.(t) ?? 1) * power, [x, y] = travel(q, luck), z = size(q), pose: Pose = { x: x * k, y: y * k, ...turn(q, luck) };
      for (const c of ['s', 'sx', 'sy'] as const) if (z[c] !== undefined) pose[c] = Math.max(0.02, 1 + (z[c]! - 1) * Math.min(1.15, k));
      if (z.o !== undefined) pose.o = 1 + (z.o - 1) * Math.min(1, k);
      return pose;
    },
  };
}

/* ───────── The whole keypad ───────── */

/** Who goes first: 0 starts at once, 1 goes last. Also decides how tiles cover the screen. */
export const ORDER: ((s: Seat, r: Rnd) => number)[] = [
  (s) => s.d / 460, (s) => 1 - s.d / 460, (s) => s.gx, (s) => 1 - s.gx, (s) => s.gy / 8, (s) => 1 - s.gy / 8,
  (s) => (s.gx + s.gy / 8) / 2, (s) => (1 - s.gx + s.gy / 8) / 2, (_s, r) => r(), (s) => ((s.gy + Math.round(s.gx * 5)) % 2) * 0.6,
  (s) => (Math.atan2(s.dy, s.dx) / TAU + 0.5) * 0.75 + s.d / 1900, (s) => Math.abs(s.gx - 0.5) * 2, (s) => (s.gy + (s.gy % 2 ? 1 - s.gx : s.gx)) / 9, () => 0,
];
const ACT: ((t: number, s: Seat, l: Luck) => Pose)[] = [
  (t) => ({ y: through(t, [0, -30, 5, -8, 0]) }),
  (t, _s, l) => ({ rx: l.d * 360 * ease(t) }),
  (t, _s, l) => ({ ry: l.d * 360 * ease(t) }),
  (t, _s, l) => ({ r: l.d * 360 * out(t) }),
  (t) => ({ s: through(t, [1, 0.02, 0.02, 1.15, 1]) }),
  (t) => ({ s: through(t, [1, 1.5, 0.9, 1.06, 1]) }),
  (t, s) => { const k = Math.min(44, 2800 / (s.d + 40)) * through(t, [0, 1, 0.25, -0.15, 0]) / (s.d || 1); return { x: s.dx * k, y: s.dy * k }; },
  (t, s) => { const k = through(t, [0, 0.35, 0.6, 0.6, -0.05, 0]); return { x: -s.dx * k, y: -s.dy * k, s: s.self ? 1 + k * 0.5 : 1 - k * 0.9 }; },
  (t, _s, l) => ({ y: through(t, [0, 50 + 60 * l.a, 60 + 60 * l.a, -6, 0]), r: l.d * through(t, [0, 40 + 50 * l.b, 45 + 50 * l.b, -8, 0]) }),
  (t, _s, l) => ({ x: Math.sin(t * 40 + l.a * 6) * 6 * hump(t), r: Math.sin(t * 34 + l.b * 6) * 5 * hump(t) }),
  (t, s) => ({ x: (s.gy % 2 ? 1 : -1) * through(t, [0, 72, 60, -10, 0]) }),
  (t, s) => ({ ry: (s.dx > 0 ? 1 : -1) * through(t, [0, 48, -20, 8, 0]), rx: (s.dy > 0 ? -1 : 1) * through(t, [0, 40, -16, 6, 0]) }),
  (t) => ({ sx: 1 + 0.36 * damp(t, 6), sy: 1 - 0.34 * damp(t, 6) }),
  (t) => ({ o: through(t, [1, 0, 0, 1, 1]), y: through(t, [0, -26, 26, 0, 0]) }),
  (t, s, l) => { const a = l.d > 0 ? ease(t) * TAU : -ease(t) * TAU, k = Math.min(1, 150 / (s.d + 1)); return { x: (s.dx * Math.cos(a) - s.dy * Math.sin(a) - s.dx) * k, y: (s.dx * Math.sin(a) + s.dy * Math.cos(a) - s.dy) * k }; },
  (t) => (t < 0.5 ? { y: 260 * (t * 2) ** 2.4, o: 1 - (t * 2) ** 3 } : { y: -200 * (1 - bounce(t * 2 - 1)), o: Math.min(1, (t - 0.5) * 6) }),
  (t, s) => ({ x: (1 - 2 * s.gx) * s.w * 0.92 * through(t, [0, 1, 1, 0]), s: through(t, [1, 0.8, 0.8, 1]) }),
];
const GAIT = [{ spread: 180, ms: 380 }, { spread: 420, ms: 440 }, { spread: 640, ms: 540 }, { spread: 60, ms: 600 }, { spread: 300, ms: 860, twice: true }];

export const BOARDS_MADE = { families: ACT.length, variations: ORDER.length * GAIT.length };
export const boardCount = BOARDS_MADE.families * BOARDS_MADE.variations;

/** Keypad animation number `n`, for the key in this seat. `seed` is shared by every key, `r` is this key's own. */
export function makeBoard(n: number, s: Seat, seed: number, r: Rnd): Motion & { delay: number } {
  const act = ACT[n % ACT.length], v = Math.floor((n % boardCount) / ACT.length), also = partners(n, boardCount).map((k) => ACT[k % ACT.length]), order = ORDER[v % ORDER.length], gait = GAIT[Math.floor(v / ORDER.length) % GAIT.length];
  const luck: Luck = { ...luckOf(r), d: stream(seed)() < 0.5 ? -1 : 1 };
  const whole = (t: number): Pose => also.reduce((p, f) => { const q = f(t, s, luck); for (const [k, x] of Object.entries(q) as [keyof Pose, number][]) p[k] = k === 'x' || k === 'y' || k[0] === 'r' ? (p[k] ?? 0) + x : (p[k] ?? 1) * x; return p; }, { ...act(t, s, luck) });
  return {
    delay: Math.round(Math.min(1, Math.max(0, order(s, r))) * gait.spread), ms: gait.ms,
    at: (t) => {
      if (!gait.twice) return whole(t);
      const second = t >= 0.55, p = whole(second ? (t - 0.55) / 0.45 : t / 0.55);
      if (!second) return p;
      // The encore is smaller, except turns, which have to land facing forwards.
      return Object.fromEntries(Object.entries(p).map(([k, x]) => [k, k === 'r' || k === 'rx' || k === 'ry' ? (Math.abs(x) > 100 ? x : x * 0.5) : k === 'x' || k === 'y' ? x * 0.5 : 1 + (x - 1) * 0.5]));
    },
  };
}

/* ───────── Things that fly out ───────── */

type Point = [number, number];
const DOTS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
const around = (corners: Point[]) => (k: number): Point => { const p = k * corners.length, i = Math.floor(p) % corners.length, q = p - Math.floor(p), a = corners[i], b = corners[(i + 1) % corners.length]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; };
const curve = (f: (k: number) => Point) => (n: number): Point[] => Array.from({ length: n }, (_, i) => f(i / n));
const polar = (radius: (a: number) => number) => curve((k) => { const a = k * TAU - Math.PI / 2, q = radius(a + Math.PI / 2); return [Math.cos(a) * q, Math.sin(a) * q]; });
/** The shape the pieces make together, about one unit across each way. */
const FORM: ((n: number, r: Rnd, digit: number) => Point[])[] = [
  polar(() => 1),
  curve((k) => { const a = k * TAU; return [(16 * Math.sin(a) ** 3) / 17, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17]; }),
  polar((a) => { const f = ((a / TAU) * 5) % 1; return 0.45 + 0.6 * Math.abs(2 * f - 1); }),
  curve((k) => [Math.cos(k * 2 * TAU) * (0.15 + 0.85 * k), Math.sin(k * 2 * TAU) * (0.15 + 0.85 * k)]),
  curve(around([[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]])),
  curve(around([[0, -1], [0.95, 0.7], [-0.95, 0.7]])),
  curve((k) => [Math.sin(k * TAU) * 1.15, Math.sin(2 * k * TAU) * 0.5]),
  (n, r) => { const a = r() * Math.PI; return Array.from({ length: n }, (_, i): Point => { const k = (2 * i) / (n - 1) - 1; return [k * Math.cos(a) * 1.15, k * Math.sin(a) * 1.15]; }); },
  polar((a) => 0.4 + 0.65 * Math.abs(Math.cos(2.5 * a))),
  (n, r) => Array.from({ length: n }, (): Point => { const a = r() * TAU, q = Math.sqrt(0.08 + r() * 0.92); return [Math.cos(a) * q, Math.sin(a) * q]; }),
  (n) => Array.from({ length: n }, (_, i): Point => { if (i < 2) return [i ? 0.36 : -0.36, -0.5]; const a = ((i - 2) / (n - 3)) * 2.5 + 0.32; return [-Math.cos(a) * 0.9, Math.sin(a) * 0.8 - 0.05]; }),
  (n) => Array.from({ length: n }, (_, i): Point => { const half = Math.ceil(n / 2), k = i < half ? (2 * i) / (half - 1) - 1 : (2 * (i - half + 0.5)) / (n - half) - 1; return i < half ? [k, 0] : [0, k]; }),
  (_n, _r, digit) => [...DOTS[digit]].flatMap((c, i): Point[] => (c === '1' ? [[(i % 3 - 1) * 0.6, (Math.floor(i / 3) - 2) * 0.5]] : [])),
  curve((k) => [(2 * k - 1) * 1.25, Math.sin(k * 1.5 * TAU) * 0.45]),
  // Made up on the spot: flowers with any number of petals, and tangled loops.
  (n, r) => { const petals = 2 + Math.floor(r() * 7), deep = 0.2 + r() * 0.6, sharp = 0.5 + r() * 2; return polar((a) => 1.1 - deep * Math.abs(Math.sin((petals * a) / 2)) ** sharp)(n); },
  (n, r) => { const p = 1 + Math.floor(r() * 4), q = 1 + Math.floor(r() * 4), o = r() * TAU; return curve((k) => [Math.sin(p * k * TAU + o), Math.sin((p === q ? q + 1 : q) * k * TAU)])(n); },
];
const fade = (t: number, from: number) => (t < from ? 1 : Math.max(0, 1 - (t - from) / (1 - from)));
const grow = (t: number, by: number) => out(Math.min(1, t / by));
const spun = ([x, y]: Point, a: number): Point => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** What a flight knows: this piece's place in the shape, the shape itself, its size, its luck and the room around it. */
type Fly = { f: Point; at: (k: number) => Point; k: number; R: number; d: number; a: number; b: number; vx: number; vy: number; W: number; H: number; cx: number; cy: number };
/** Offset from the middle of the shape, then opacity and size. */
const FLIGHT: { ms: number; go: (t: number, q: Fly) => [number, number, number, number] }[] = [
  { ms: 820, go: (t, { f, R }) => { const e = out(t); return [f[0] * R * 1.35 * e, f[1] * R * 1.35 * e, fade(t, 0.5), grow(t, 0.2)]; } },
  { ms: 1250, go: (t, { f, R, vx }) => { const e = grow(t, 0.32), g = Math.max(0, t - 0.42); return [f[0] * R * e + vx * 60 * g, f[1] * R * e + 900 * g * g, fade(t, 0.8), e]; } },
  { ms: 760, go: (t, { f, R, d }) => { const q = (1 - t) ** 1.5, [x, y] = spun(f, d * t * 2.6); return [x * R * 1.9 * q, y * R * 1.9 * q, Math.min(1, t * 6, (1 - t) * 8), 0.35 + q * 0.8]; } },
  { ms: 1200, go: (t, { f, R, d }) => { const [x, y] = spun(f, d * t * 5.4), g = grow(t, 0.25); return [x * R * g, y * R * g, fade(t, 0.75), g]; } },
  { ms: 1350, go: (t, { f, R, a, k }) => { const g = grow(t, 0.25); return [f[0] * R * g + Math.sin(t * 8 + a * 6 + k) * 13 * t, f[1] * R * g - 230 * t * t, fade(t, 0.7), g]; } },
  { ms: 1200, go: (t, { at, k, R, d }) => { const [x, y] = at((k + d * t * 1.1 + 2) % 1), g = grow(t, 0.15); return [x * R * g, y * R * g, fade(t, 0.8), 0.7 + 0.5 * Math.abs(Math.sin((k + t) * Math.PI))]; } },
  { ms: 1300, go: (t, { f, R, cy, k }) => { const q = Math.min(1, Math.max(0, t - k * 0.12) / 0.62), h = bounce(q); return [f[0] * R, f[1] * R - (cy + 80) * (1 - h), Math.min(1, q * 9) * fade(t, 0.82), 1]; } },
  { ms: 1000, go: (t, { f, R, d, W }) => { const s = through(t, [0, -50, -56, W * 0.5, W * 0.95]), g = grow(t, 0.2), pull = 1 + Math.max(0, t - 0.5) * 0.8; return [f[0] * R * g * pull + d * s, f[1] * R * g / pull, fade(t, 0.72), g]; } },
  { ms: 1250, go: (t, { f, R }) => { const p = (0.72 + 0.34 * Math.sin(t * 3 * TAU - 1.2)) * grow(t, 0.15); return [f[0] * R * p, f[1] * R * p, fade(t, 0.8), 0.65 + p * 0.5]; } },
  { ms: 1200, go: (t, { f, R, vx, vy }) => { const g = grow(t, 0.25), b = Math.max(0, t - 0.4); return [f[0] * R * g + vx * 330 * b, f[1] * R * g + (vy * 300 - 90) * b + 460 * b * b, fade(t, 0.72), g]; } },
  { ms: 1200, go: (t, { f, R, a, k }) => { const q = Math.min(1, Math.max(0, t - k * 0.2) / 0.8), up = 4 * (120 + 70 * a) * q * (1 - q); return [f[0] * R * 1.3 * q, f[1] * R * q + 70 * (1 - q) - up, (q ? 1 : 0) * fade(t, 0.85), grow(q, 0.2)]; } },
  { ms: 1200, go: (t, { f, R, d }) => { const g = grow(t, 0.2), c = Math.cos(d * t * 2 * TAU); return [f[0] * R * g * c, f[1] * R * g, fade(t, 0.8), g * (0.75 + 0.35 * Math.abs(c))]; } },
  { ms: 1450, go: (t, { f, R, d, W }) => { const g = grow(t, 0.15); return [f[0] * R * 0.8 * g + d * W * 0.75 * t * t, f[1] * R * 0.8 * g - Math.abs(Math.sin(t * 5 * Math.PI)) * 34, fade(t, 0.82), g]; } },
  { ms: 1300, go: (t, { f, R, k }) => { const q = (t - k * 0.45) / 0.55, s = q <= 0 ? 0 : q < 0.25 ? (q / 0.25) * 1.4 : q < 0.4 ? 1.4 - ((q - 0.25) / 0.15) * 0.4 : 1; return [f[0] * R * 1.05, f[1] * R * 1.05, q > 0 ? fade(q, 0.65) : 0, s]; } },
  { ms: 1050, go: (t, { f, R, d }) => { const [x, y] = spun(f, d * (1 - (1 - t) ** 2) * 8); return [x * R * 1.4 * t, y * R * 1.4 * t, fade(t, 0.68), 0.4 + t]; } },
  { ms: 1600, go: (t, { f, R, d, W, cx, b }) => { const room = Math.max(60, W - R * 1.4), raw = cx - R * 0.7 + d * t * W * (1.1 + b * 0.5), m = ((raw % (2 * room)) + 2 * room) % (2 * room), px = R * 0.7 + (m > room ? 2 * room - m : m), g = grow(t, 0.12); return [px - cx + f[0] * R * 0.62 * g, f[1] * R * 0.62 * g + Math.sin(t * 2 * TAU) * 40, fade(t, 0.85), g]; } },
];
const CARGO: Piece['draw'][][] = [['art'], ['label'], ['dot'], ['chip'], ['art', 'label'], ['dot', 'art'], ['digit'], ['ring', 'digit']];
const HEFT: Record<Piece['draw'], number> = { art: 25, label: 26, dot: 11, chip: 11, digit: 25, ring: 18, word: 24, line: 40 };
/** How each piece carries itself: upright, spinning, big and small, or twinkling. */
const CARRY: ((t: number, i: number, k: number, d: number) => [number, number])[] = [
  (t, i) => [Math.sin(t * 7 + i) * 12, 1], (t, i, _k, d) => [d * t * (400 + (i % 3) * 160), 1], (t, i) => [(i % 2 ? 1 : -1) * t * 90, i % 2 ? 1.45 : 0.75], (t, i) => [0, 0.72 + 0.5 * Math.abs(Math.sin(t * 11 + i * 1.7))],
];

export const BURSTS_MADE = { families: FLIGHT.length, variations: FORM.length * CARGO.length * CARRY.length };
export const burstCount = BURSTS_MADE.families * BURSTS_MADE.variations;

/** Burst number `n`. On the display, `fill` makes it bigger, busier and centred. */
export function makeBurst(n: number, fill?: { count: number; R: number; ms: number }): Burst {
  const more = partners(n, burstCount).slice(0, 2).map((k) => makeBurst(k, fill));
  if (more.length) { const first = makeBurst(n % burstCount, fill), all = [first, ...more], each = Math.ceil(16 / all.length); return { ms: Math.max(...all.map((b) => b.ms)), pieces: (s) => all.flatMap((b) => b.pieces(s).slice(0, fill ? 14 : each)) }; }
  const flight = FLIGHT[n % FLIGHT.length]; let v = Math.floor(n / FLIGHT.length);
  const form = FORM[v % FORM.length]; v = Math.floor(v / FORM.length);
  const cargo = CARGO[v % CARGO.length], carry = CARRY[Math.floor(v / CARGO.length) % CARRY.length];
  return {
    ms: fill?.ms ?? flight.ms,
    pieces: ({ x, y, W, H, r, label }) => {
      const said = label && /^\d$/.test(label) ? Number(label) : Math.floor(r() * 10);
      const pts = form(fill?.count ?? (cargo[0] === 'dot' || cargo[0] === 'chip' ? 11 : 8), r, said), R = fill?.R ?? 58 + r() * 46, d = r() < 0.5 ? -1 : 1, a = r(), b = r();
      // Shapes open above the finger, and shuffle inwards from the edges so they can be seen.
      const cx = fill ? x : Math.max(Math.min(W / 2, R * 0.9), Math.min(Math.max(W / 2, W - R * 0.9), x)), cy = fill ? y : Math.max(R + 10, y - 34 - r() * 50);
      const at = (k: number): Point => { const p = k * pts.length, i = Math.floor(p) % pts.length, q = p - Math.floor(p), m = pts[(i + 1) % pts.length]; return [pts[i][0] + (m[0] - pts[i][0]) * q, pts[i][1] + (m[1] - pts[i][1]) * q]; };
      return pts.map((f, i): Piece => {
        const draw = cargo[i % cargo.length], fly: Fly = { f, at, k: i / pts.length, R, d, a, b, vx: r() * 2 - 1, vy: r() * 2 - 1, W, H, cx, cy };
        return {
          draw, size: HEFT[draw] * (fill ? 1.05 : 1), pick: Math.floor(r() * 1000), tint: Math.floor(r() * 1000),
          path: (t): Frame => { const [px, py, o, s] = flight.go(t, fly), [turn, puff] = carry(t, i, fly.k, d), k = Math.min(1, t * 3.4); return { x: x + (cx - x) * k + px, y: y + (cy - y) * k + py, r: turn, s: s * puff, o: t >= 1 ? 0 : o }; },
        };
      });
    },
  };
}

/* ───────── Dealing them out ───────── */

const shuffled = (n: number, r: Rnd) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/**
 * Turns "the 1st, 2nd, 3rd… animation this person sees" into animation numbers. No number ever comes
 * up twice, neighbours never share a family, and `salt` gives each person their own order. After every
 * single has played it moves on to numbers past the end of the list, which are pairs, then threes. Because it is a sum and not a list, only the count needs saving.
 */
export function dealer({ families, variations }: { families: number; variations: number }, salt: number): (n: number) => number {
  let cached = -1, order: number[] = [];
  const raw = (round: number) => shuffled(families, stream(`${salt}|${round}`));
  return (n) => {
    const round = Math.floor(n / families), cycle = Math.floor(round / variations);
    if (round !== cached) {
      order = raw(round);
      if (round && families > 2 && order[0] === raw(round - 1)[families - 1]) [order[0], order[1]] = [order[1], order[0]];
      cached = round;
    }
    const family = order[n % families], r = stream(`${salt}~${cycle}~${family}`), start = Math.floor(r() * variations);
    let stride = 1 + Math.floor(variations * (0.55 + r() * 0.3));
    while (gcd(stride, variations) !== 1) stride++;
    return family + families * ((start + (round % variations) * stride) % variations) + families * variations * cycle;
  };
}
