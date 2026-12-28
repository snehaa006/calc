/**
 * One number, one performance. Press =, a number is drawn, and its digits (in a mixed base) choose
 * the world, the dance, the crash and the way the answer lands. Whatever is left over once those are
 * chosen becomes twists: a second dance, another world on top, clones, more cameras. Numbers have no
 * upper limit, so neither do the twists, and there is no last show. The number also seeds every small
 * detail, so no two numbers play alike, and the same number always plays the same.
 *
 * Nothing here draws. Every function answers "where is it at time t", with t from 0 to 1.
 */
import { stream } from '../look/genes';
import type { Pose } from './forge';

export const PARTS = { world: 15, dance: 18, impact: 9, reveal: 11, skin: 6, camera: 6, palette: 7, echo: 3 } as const;
export type Part = keyof typeof PARTS;
export const TWIST = ['dance', 'world', 'costumes', 'mirror', 'camera', 'crash', 'sway', 'hues', 'encore', 'visitors'] as const;
export type Twist = { kind: (typeof TWIST)[number]; seed: number };
/** `id` is the whole number as text, `n` a plain-sized stand-in for sums. */
export type Plan = Record<Part, number> & { id: string; n: number; twists: Twist[] };
export type Num = number | string | bigint;
const NAMES = Object.keys(PARTS) as Part[], big = (x: Num) => BigInt(x), ZERO = big(0), ONE = big(1);
/** How many shows there are before the first twist. */
export const PLANS = NAMES.reduce((t, k) => t * PARTS[k], 1);
const STIR = 7_368_787, SHIFT = 1_618_033, SEEDS = 100, EACH = big(TWIST.length * SEEDS), SAFE = big('9007199254740881');

export function planOf(num: Num): Plan {
  const whole = big(num), p = { id: whole.toString(), n: Number(whole % SAFE), twists: [] as Twist[] } as Plan;
  let v = (Number(whole % big(PLANS)) * STIR + SHIFT) % PLANS, rest = whole / big(PLANS);
  for (const k of NAMES) { p[k] = v % PARTS[k]; v = Math.floor(v / PARTS[k]); }
  while (rest > ZERO) { rest -= ONE; const d = Number(rest % EACH); p.twists.push({ kind: TWIST[d % TWIST.length], seed: Math.floor(d / TWIST.length) }); rest /= EACH; }
  return p;
}
/** The seeds of every twist of one kind. Screens are finite even if numbers aren't, so each kind shows its first few. */
export const twists = (p: Plan, kind: Twist['kind'], most: number) => p.twists.filter((t) => t.kind === kind).slice(0, most).map((t) => t.seed);

/** The shortest a show number gets. There is no longest. */
export const SHORTEST = 7;
export const poolOf = (digits: number) => big(`9${'0'.repeat(digits - 1)}`);
/**
 * The `k`th number of this many digits that this person draws. It looks random, and visits every one
 * of them before repeating. When a length runs out there is always a longer one.
 */
export function drawNumber(k: number, salt: number, digits = SHORTEST): string {
  const size = poolOf(digits), low = size / big(9), r = stream(digits === SHORTEST ? `show${salt}` : `show${salt}|${digits}`);
  const some = () => big(Array.from({ length: digits + 2 }, () => Math.floor(r() * 10)).join('')) % size;
  let start: bigint, stride: bigint;
  if (digits === SHORTEST) { start = big(Math.floor(r() * 9e6)); stride = big(2_000_000 + Math.floor(r() * 5_000_000)); } else { start = some(); stride = some() + ONE; }
  // Pools are nine times a power of ten, so a step that shares no 2, 3 or 5 with them reaches everywhere.
  while ([2, 3, 5].some((f) => stride % big(f) === ZERO)) stride += ONE;
  return (low + ((start + (big(k) % size) * stride) % size)).toString();
}
/** 6,663,191 as people write it. Very long ones keep their two ends. */
export function written(num: Num): string {
  const s = String(num), group = (x: string) => x.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return s.length > 24 ? `${group(s.slice(0, 9))}…${group(s.slice(-9))}` : group(s);
}

/* ───────── The running order ───────── */

const LENGTH = 3400;
/** Longer numbers sometimes earn an encore. */
export const lengthOf = (p: Plan) => Math.round(LENGTH * (1 + 0.13 * twists(p, 'encore', 3).length));
/** Stage opens, the dance, everything pulled together, crash, answer has landed, curtain. */
export const CUE = { open: 0.1, pull: 0.54, hit: 0.62, land: 0.78, leave: 0.915 };
const TAU = Math.PI * 2;
export const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const between = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
export const out = (t: number) => 1 - (1 - t) ** 3;
const back = (t: number, k = 1.9) => 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2;
const bounce = (t: number) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) { t -= 1.5 / d; return n * t * t + 0.75; } if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + 0.9375; } t -= 2.625 / d; return n * t * t + 0.984375; };
const tri = (p: number) => { const q = ((p % 1) + 1) % 1; return 1 - 4 * Math.abs(q - 0.5); };
const DEG = 180 / Math.PI;
/** Scenery speeds up into the crash, then eases off so the answer can be read. */
export const drive = (t: number) => (t < CUE.hit ? 0.35 * t + 1.05 * t * t : 0.35 * CUE.hit + 1.05 * CUE.hit ** 2 + (t - CUE.hit) * 0.42);

/* ───────── The dance ───────── */

/** `k` is the actor's place in line from 0 to 1, `home` its spot in the written sum. */
export type Actor = { i: number; n: number; k: number; op: boolean; home: number; a: number; b: number; c: number };
export type Room = { R: number; V: number; d: number };
type Dance = (q: number, m: Actor, w: Room) => Pose;
const wind = (q: number, turns: number) => TAU * turns * (0.35 * q + 0.65 * q * q);
const spin = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

export const DANCES: Record<string, Dance> = {
  orbit: (q, m, { R, V, d }) => { const f = (m.i / m.n) * TAU + d * wind(q, 2.6); return { x: R * Math.cos(f), y: V * 0.36 * Math.sin(f) + V * 0.2 * Math.sin(f * 0.5 + q * 3), s: 0.95 + 0.6 * Math.sin(f), r: 16 * Math.cos(f) }; },
  helix: (q, m, { R, V, d }) => { const f = m.k * TAU * 1.3 + d * wind(q, 2.8); return { x: R * 0.8 * Math.cos(f), y: (m.k - 0.5) * 1.7 * V, s: 0.9 + 0.5 * Math.sin(f), ry: 50 * Math.cos(f) }; },
  snake: (q, m, { R, V, d }) => { const p = q * 1.5 + q * q * 0.9 - m.k * 0.26; return { x: d * R * Math.sin(p * TAU), y: V * 0.75 * Math.sin(p * TAU * 1.5 + 0.6), r: 40 * Math.cos(p * TAU), s: 1.25 - m.k * 0.45 }; },
  juggle: (q, m, { R, V, d }) => { const p = q * 3.2 + m.i / m.n, f = p % 1, side = Math.floor(p) % 2 ? 1 : -1; return { x: d * side * R * 0.75 * (1 - 2 * smooth(f)), y: V * 0.62 - 4 * V * 1.25 * f * (1 - f), r: side * 360 * f, sy: 1 - 0.3 * Math.max(0, 1 - Math.min(f, 1 - f) * 12), s: 1.1 }; },
  clash: (q, m, { R }) => { const beat = Math.abs(Math.cos(q * 3 * Math.PI)), hit = (1 - beat) ** 4; if (m.op) return { x: 0, y: 0, s: 1.2 + hit * 1.3 + q * 0.4, r: Math.sin(q * 60) * 14 * hit }; const side = m.k < 0.5 ? -1 : 1; return { x: side * (R * 0.2 + R * 0.95 * beat) + (m.a - 0.5) * 20, y: (m.b - 0.5) * 130 * beat, r: side * (28 * hit - 14 * beat), sx: 1 - 0.35 * hit, sy: 1 + 0.35 * hit, s: 1.25 }; },
  saw: (q, m, { R, V, d }) => { if (m.op) { const g = smooth(between(q, 0, 0.35)); return { x: R * 0.25 * Math.sin(q * 9), y: V * 0.15 * Math.sin(q * 13), s: 1 + 2.6 * g, r: d * 2600 * q * q }; } const f = (m.i / m.n) * TAU + d * wind(q, 1.4), rad = 1 + 0.12 * Math.sin(q * 46 + m.i); return { x: R * 0.95 * rad * Math.cos(f), y: V * 0.62 * rad * Math.sin(f), r: Math.sin(q * 50 + m.i) * 18, s: 1.05 }; },
  pinball: (q, m, { R, V }) => ({ x: R * 1.05 * tri(q * (1.6 + 2.4 * m.a) + m.b), y: V * 0.95 * tri(q * (1.4 + 2.2 * m.c) + m.a), r: q * 900 * (m.b - 0.5) * 2, s: 1 + 0.25 * Math.sin(q * 20 + m.i) }),
  gravity: (q, m, { R, V }) => { const f = between(q, m.k * 0.22, 0.42 + m.k * 0.22), up = between(q, 0.72, 1) ** 2, h = bounce(f), thud = f > 0.3 && f < 0.44 ? 0.4 : 0; return { x: m.home * 1.1 + (m.a - 0.5) * 30, y: -V * 1.1 + V * 1.75 * h - V * 2.3 * up, r: (m.b - 0.5) * 70 * h + up * 200 * (m.c - 0.5), sy: 1 - thud + up * 0.7, sx: 1 + thud - up * 0.25, s: 1.15, o: 1 - up * 0, ry: 0 * R }; },
  carousel: (q, m, { R, V, d }) => { const f = (m.i / m.n) * TAU + d * wind(q, 2.2); return { x: R * 1.05 * Math.sin(f), y: V * 0.12 * Math.sin(2 * f + q * 5), ry: Math.sin(f) * 65, s: 0.95 + 0.65 * Math.cos(f), o: 0.55 + 0.45 * clamp(Math.cos(f) + 0.8) }; },
  zerog: (q, m, { R, V }) => ({ x: R * 0.95 * Math.sin(TAU * (q * (0.5 + m.a) + m.b)), y: V * 0.85 * Math.sin(TAU * (q * (0.45 + m.b) + m.c)), rx: 48 * Math.sin(q * 11 + m.a * 6), ry: 52 * Math.sin(q * 9 + m.b * 6), r: 420 * q * (m.c - 0.5), s: 1.2 + 0.4 * Math.sin(TAU * (q + m.a)) }),
  disco: (q, m, { V, d }) => { const p = q * 5 + m.k * 0.6, j = Math.abs(Math.sin(p * Math.PI)); return { x: m.home * (1 + 0.18 * Math.sin(q * 5 * Math.PI)), y: -V * 0.42 * j + V * 0.1, r: d * (Math.floor(p) % 2 ? 1 : -1) * 24 * j, sy: 0.72 + 0.6 * j, sx: 1.25 - 0.4 * j, s: 1.15 + 0.3 * q }; },
  cradle: (q, m, { V }) => { const c = Math.cos(q * q * 8 * Math.PI + q * 4), L = V * 1.5, end = m.i === 0 ? -Math.max(0, c) : m.i === m.n - 1 ? Math.max(0, -c) : 0.05 * Math.sin(q * 60 + m.i), a = end * 1.05; return { x: m.home * 0.8 + L * Math.sin(a), y: -L * (1 - Math.cos(a)) + V * 0.1, r: -a * DEG, s: 1.25 }; },
  tornado: (q, m, { R, V, d }) => { const f = m.k * TAU * 1.8 + d * wind(q, 4), wide = 0.2 + 0.85 * m.k; return { x: R * wide * Math.cos(f) + R * 0.2 * Math.sin(q * 7), y: V * (0.75 - 1.6 * m.k) + 14 * Math.sin(f * 2), s: 0.7 + 0.4 * m.k + 0.35 * Math.sin(f), r: 30 * Math.cos(f) }; },
  propeller: (q, m, { d }) => { const f = d * wind(q, 3), [x, y] = spin(m.home * (1.05 + 0.25 * Math.sin(q * 9)), 0, f); return { x, y, r: f * DEG, s: 1.15 }; },
  punch: (q, m, { d }) => { const z = 1 + 1.15 * Math.abs(Math.sin(q * 3 * Math.PI)) ** 0.7, a = d * 0.4 * Math.sin(q * 3 * TAU), [x, y] = spin(m.home * Math.min(1.7, z), 0, a); return { x, y, r: a * DEG, s: z * (m.op ? 1.15 : 1) }; },
  teleport: (q, m, { R, V }) => { const step = Math.min(8, Math.floor(q * 9)), f = q * 9 - step, r = stream(`${m.a}${step}`); return { x: (r() * 2 - 1) * R, y: (r() * 2 - 1) * V * 0.8, r: (r() - 0.5) * 60, s: (0.8 + r() * 1.1) * (f < 0.25 ? 0.2 + f * 3.4 : 1.05), o: f < 0.1 ? 0.2 : f > 0.92 ? 0.3 : 1 }; },
  coaster: (q, m, { R, V, d }) => { const u = (((q * 1.5 + q * q * 0.6 - m.k * 0.24) % 1) + 1) % 1, f = u * 3 * TAU; return { x: d * (R * 1.25 * (2 * u - 1) - R * 0.36 * Math.sin(f)), y: V * 0.5 * Math.cos(f) + V * 0.12 * Math.sin(u * TAU), r: d * (((f * DEG) % 360) - 180), s: 1.05, o: Math.min(1, u * 9, (1 - u) * 9) }; },
  spotlight: (q, m, { R, V }) => { const slot = 1 / m.n, on = between(q, m.i * slot * 0.92, m.i * slot * 0.92 + slot * 0.4) * (1 - between(q, m.i * slot * 0.92 + slot * 0.75, (m.i + 1) * slot)), g = smooth(on), f = (m.i / m.n) * TAU + q * 4; return { x: R * Math.cos(f) * (1 - g), y: V * 0.8 * Math.sin(f) * (1 - g), s: 0.75 + 3 * g, r: -20 * g + 40 * g * q }; },
};
const DANCE_LIST = Object.values(DANCES);
export const danceName = (p: Plan) => Object.keys(DANCES)[p.dance];

/** Where one piece of the sum is: lifted out of the display, dancing, dragged in, gone. */
export function actorAt(plan: Plan, m: Actor, w: Room, from: { x: number; y: number }): (t: number) => Pose {
  // Extra dances follow one another, each melting into the next.
  const dances = [plan.dance, ...twists(plan, 'dance', 3).map((s) => plan.dance + 1 + (s % (DANCE_LIST.length - 1)))].map((i) => DANCE_LIST[i % DANCE_LIST.length]), sways = twists(plan, 'sway', 3);
  const still = { x: 0, y: 0, r: 0, rx: 0, ry: 0, s: 1, sx: 1, sy: 1, o: 1 }, keys = Object.keys(still) as (keyof typeof still)[];
  const step = (q: number) => {
    const at = Math.min(q * dances.length, dances.length - 1e-6), i = Math.floor(at), p = { ...still, ...dances[i](q, m, w) }, k = i < dances.length - 1 ? smooth(between(at - i, 0.7, 1)) : 0;
    if (k) { const next = { ...still, ...dances[i + 1](q, m, w) }; for (const c of keys) p[c] += (next[c] - p[c]) * k; }
    for (const s of sways) { const f = TAU * ((1 + (s % 7) * 0.6) * q + m.i * (0.07 + (s % 11) * 0.03)); p.x += 24 * Math.sin(f + s); p.y += 24 * Math.cos(f * 1.3 + s); p.s *= 1 + 0.14 * Math.sin(f * 1.7); }
    return p;
  };
  return (t) => {
    if (t >= CUE.hit) return { x: 0, y: 0, s: 0.02, o: 0, r: 0, rx: 0, ry: 0, sx: 1, sy: 1 };
    const up = back(between(t, 0.005 + m.k * 0.02, CUE.open + m.k * 0.02), 1.5), join = smooth(between(t, CUE.open, CUE.open + 0.09)), q = between(t, CUE.open, CUE.hit), g = between(t, CUE.pull, CUE.hit), pull = g * g * g;
    const p = step(q), mix = (home: number, away: number) => home + (away - home) * join;
    const hx = from.x + m.home * 0.35 + (m.home - from.x - m.home * 0.35) * up, hy = from.y * (1 - up);
    return {
      x: mix(hx, p.x) * (1 - pull), y: mix(hy, p.y) * (1 - pull), r: mix(0, p.r) + w.d * 540 * pull, rx: mix(0, p.rx) * (1 - pull), ry: mix(0, p.ry) * (1 - pull),
      s: Math.max(0.05, mix(0.35 + 0.65 * up, p.s) * (1 + 0.25 * hump(between(t, CUE.pull - 0.05, CUE.pull + 0.03)) - 0.75 * pull)), sx: mix(1, p.sx), sy: mix(1, p.sy), o: clamp(mix(1, p.o)),
    };
  };
}
const hump = (t: number) => Math.sin(Math.PI * t);

/* ───────── The answer ───────── */

/** `j` of `m` pieces of the answer, `home` where it belongs. */
type Land = (q: number, a: { j: number; m: number; k: number; home: number; a: number; b: number }, w: { W: number; H: number; d: number }) => Pose;
const wait = (q: number, k: number, share = 0.45) => between(q, k * share, k * share + 1 - share);
export const REVEALS: Record<string, Land> = {
  slam: (q, { home }) => { const f = between(q, 0, 0.42), s = 9 - 8 * f * f * f, j = between(q, 0.42, 1); return { x: home * s, y: 0, s: s * (1 + 0.16 * Math.sin(j * 16) * (1 - j)), o: between(q, 0, 0.12) }; },
  drop: (q, { k, home, a }, { H }) => { const f = wait(q, k, 0.4), h = bounce(f); return { x: home, y: -H * 0.75 * (1 - h), r: (1 - h) * (a - 0.5) * 160, o: f > 0 ? 1 : 0 }; },
  whirl: (q, { home }, { d }) => { const e = out(q), [x, y] = spin(home * (3 - 2 * e), 0, d * (1 - e) * 9); return { x, y, r: d * (1 - e) * 9 * DEG, s: 0.1 + 0.9 * back(q), o: between(q, 0, 0.15) }; },
  flaps: (q, { k, home }) => { const f = wait(q, k, 0.5); return { x: home, y: 0, rx: 720 * (1 - out(f)), s: 0.6 + 0.4 * back(f), o: f > 0 ? 1 : 0 }; },
  rise: (q, { k, home }, { H }) => { const f = wait(q, k, 0.35); return { x: home, y: H * 0.7 * (1 - back(f, 1.6)), sy: 1 + 0.5 * hump(f), sx: 1 - 0.2 * hump(f), o: f > 0 ? 1 : 0 }; },
  elastic: (q, { home }) => { const s = q === 0 ? 0.01 : 1 + 2 ** (-8 * q) * Math.sin((q * 9 - 0.75) * (TAU / 3)) * 1.1; return { x: home * s, y: 0, s: Math.max(0.02, s), o: between(q, 0, 0.06) }; },
  scissors: (q, { j, home }, { W }) => { const f = back(between(q, 0, 0.85), 1.4), side = j % 2 ? 1 : -1; return { x: home + side * W * 1.1 * (1 - f), y: 0, r: side * 60 * (1 - f), o: 1 }; },
  stamps: (q, { k, home, a }) => { const f = between(q, k * 0.62, k * 0.62 + 0.24); return { x: home, y: 0, s: 3.6 - 2.6 * f * f, r: (a - 0.5) * 50 * (1 - f), o: f > 0 ? 1 : 0 }; },
  coins: (q, { k, home }, { H }) => { const f = wait(q, k, 0.35), e = out(f); return { x: home, y: -H * 0.34 * hump(f) * (1 - f * 0.3), ry: 1440 * (1 - e), s: 0.4 + 0.6 * e, o: f > 0 ? 1 : 0 }; },
  glitch: (q, { home, a, b }) => { const step = Math.floor(q * 9), r = stream(`${a}${step}`), k = q > 0.8 ? 0 : 1 - q; return { x: home + (r() - 0.5) * 170 * k, y: (r() - 0.5) * 120 * k, sx: 1 + (r() - 0.4) * 2.2 * k, sy: 1 + (r() - 0.5) * 1.1 * k, r: (r() - 0.5) * 34 * k * b, o: q > 0 ? 1 : 0 }; },
  spiral: (q, { k, home }, { W, d }) => { const f = wait(q, k, 0.25), e = out(f), a = d * (1 - e) * 8 + k * TAU; return { x: home * e + Math.cos(a) * W * 0.6 * (1 - e), y: Math.sin(a) * W * 0.6 * (1 - e), r: d * 360 * (1 - e), s: 0.3 + 0.7 * e, o: f > 0 ? 1 : 0 }; },
};
const REVEAL_LIST = Object.values(REVEALS);
export const revealName = (p: Plan) => Object.keys(REVEALS)[p.reveal];
export function answerAt(plan: Plan, a: { j: number; m: number; home: number }, w: { W: number; H: number; d: number }): (t: number) => Pose {
  const r = stream(`${plan.id}answer${a.j}`), me = { ...a, k: a.m > 1 ? a.j / (a.m - 1) : 0, a: r(), b: r() }, land = REVEAL_LIST[plan.reveal];
  return (t) => {
    if (t < CUE.hit) return { x: a.home, y: 0, s: 0.01, o: 0, r: 0, rx: 0, ry: 0, sx: 1, sy: 1 };
    const q = between(t, CUE.hit + 0.006, CUE.land), breathe = 1 + 0.05 * Math.sin(between(t, CUE.land, CUE.leave) * Math.PI), p = { x: 0, y: 0, r: 0, rx: 0, ry: 0, s: 1, sx: 1, sy: 1, o: 1, ...land(q, me, w) };
    return { ...p, x: p.x * breathe, s: Math.max(0.01, p.s * breathe), o: clamp(p.o) };
  };
}

/* ───────── The camera ───────── */

const CAMERAS: ((q: number, d: number) => Pose)[] = [
  (q) => ({ s: 1 + 0.16 * q }),
  (q, d) => ({ r: d * 9 * Math.sin(q * 5), s: 1.08 }),
  (q, d) => ({ r: d * 26 * q * q, s: 1.05 + 0.2 * q }),
  (q) => ({ s: 1.02 + 0.55 * q ** 3 }),
  (q, d) => ({ rx: 16 * Math.sin(q * 6), ry: d * 20 * Math.sin(q * 4.4), s: 1.1 }),
  (q) => ({ x: 9 * Math.sin(q * 31) + 6 * Math.sin(q * 17), y: 8 * Math.sin(q * 27 + 1), r: 1.6 * Math.sin(q * 23), s: 1.06 }),
];
/** Slow moves up to the crash, one good shake, then steady enough to read. */
export function cameraAt(plan: Plan, d: number): (t: number) => Pose {
  const moves = [plan.camera, ...twists(plan, 'camera', 2)].map((c) => CAMERAS[c % CAMERAS.length]), heavy = revealName(plan) === 'slam' || revealName(plan) === 'drop';
  return (t) => {
    const q = between(t, CUE.open, CUE.hit), settle = 1 - out(between(t, CUE.hit, CUE.hit + 0.07)), p = { x: 0, y: 0, r: 0, rx: 0, ry: 0, s: 1 };
    for (const move of moves) { const c = move(q, d); p.x += c.x ?? 0; p.y += c.y ?? 0; p.r += c.r ?? 0; p.rx += c.rx ?? 0; p.ry += c.ry ?? 0; p.s += (c.s ?? 1) - 1; }
    const shake = (from: number, force: number) => { const k = between(t, from, from + 0.13); return k > 0 && k < 1 ? Math.sin(k * 34) * (1 - k) ** 2 * force : 0; };
    const j = shake(CUE.hit, 26) + (heavy ? shake(CUE.hit + 0.075, 16) : 0);
    return { x: p.x * settle + j, y: p.y * settle + j * 0.7, r: p.r * settle + j * 0.12, rx: p.rx * settle, ry: p.ry * settle, s: 1 + (p.s - 1) * settle + 0.02 };
  };
}
