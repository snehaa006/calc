/**
 * Things that fly out of a key. A burst is a list of pieces and the path each one follows; paths
 * are sampled up front and played on a single clock, so a burst costs one animation however wild it is.
 */
import { makeBurst } from './forge';

export type Frame = { x: number; y: number; r?: number; s?: number; o?: number };
export type Piece = { draw: 'art' | 'word' | 'label' | 'digit' | 'dot' | 'ring' | 'line' | 'chip'; size: number; pick: number; tint: number; path: (t: number) => Frame };
export type Scene = { x: number; y: number; w: number; W: number; H: number; r: () => number; label?: string };
export type Burst = { ms: number; pieces: (s: Scene) => Piece[] };

const TAU = Math.PI * 2;
const fade = (t: number, from = 0.7) => (t < from ? 1 : 1 - (t - from) / (1 - from));
const grow = (t: number, by = 0.15) => Math.min(1, t / by);
const many = (n: number, f: (i: number, k: number) => Piece): Piece[] => Array.from({ length: n }, (_, i) => f(i, i / n));
const piece = (r: () => number, draw: Piece['draw'], size: number, path: Piece['path']): Piece => ({ draw, size, pick: Math.floor(r() * 1000), tint: Math.floor(r() * 1000), path });

export const BURSTS: Record<string, Burst> = {
  explode: { ms: 760, pieces: ({ x, y, r }) => { const n = 9 + Math.floor(r() * 6), far = 90 + r() * 90; return many(n, (_, k) => { const a = k * TAU + r() * 0.5, d = far * (0.6 + r() * 0.6), spin = r() * 720 - 360; return piece(r, 'art', 18 + r() * 16, (t) => { const e = 1 - (1 - t) ** 3; return { x: x + Math.cos(a) * d * e, y: y + Math.sin(a) * d * e, r: spin * t, s: grow(t), o: fade(t) }; }); }); } },
  fountain: { ms: 1150, pieces: ({ x, y, r }) => many(12, () => { const vx = (r() - 0.5) * 300, vy = -330 - r() * 260, spin = r() * 900 - 450, wait = r() * 0.2; return piece(r, r() < 0.3 ? 'label' : 'art', 18 + r() * 14, (t) => { const q = Math.max(0, t - wait) / (1 - wait); return { x: x + vx * q, y: y + vy * q + 620 * q * q, r: spin * q, s: q ? 1 : 0, o: fade(q, 0.8) }; }); }) },
  ghost: { ms: 820, pieces: ({ x, y, r }) => { const lean = (r() - 0.5) * 90; return [piece(r, 'label', 54, (t) => ({ x: x + lean * t, y: y - 40 - 150 * t, r: lean * 0.3 * t, s: 0.6 + t * 1.9, o: fade(t, 0.35) }))]; } },
  word: { ms: 900, pieces: ({ x, y, W, r }) => { const cx = Math.max(80, Math.min(W - 80, x + (r() - 0.5) * 80)), cy = y - 70 - r() * 40, lean = r() * 30 - 15; const pop = (t: number) => (t < 0.18 ? (t / 0.18) * 1.25 : t < 0.3 ? 1.25 - ((t - 0.18) / 0.12) * 0.25 : 1); return [piece(r, 'word', 40, (t) => ({ x: cx, y: cy - 12 * t, r: lean, s: pop(t), o: fade(t, 0.72) }))]; } },
  rings: { ms: 700, pieces: ({ x, y, r }) => { const top = 120 + r() * 130; return many(3 + Math.floor(r() * 2), (i) => piece(r, 'ring', top, (t) => { const q = Math.max(0, t - i * 0.12) / (1 - i * 0.12); return { x, y, s: 0.1 + q * 1.1, o: q ? fade(q, 0.2) : 0 }; })); } },
  orbit: { ms: 1100, pieces: ({ x, y, r }) => { const n = 5 + Math.floor(r() * 4), R = 46 + r() * 34, d = r() < 0.5 ? -1 : 1; return many(n, (_, k) => piece(r, 'art', 22, (t) => { const a = k * TAU + d * t * 9, q = t < 0.72 ? 1 : 1 + ((t - 0.72) / 0.28) * 5; return { x: x + Math.cos(a) * R * q * grow(t, 0.2), y: y + Math.sin(a) * R * q * grow(t, 0.2), r: t * 360, s: grow(t), o: fade(t, 0.8) }; })); } },
  implode: { ms: 640, pieces: ({ x, y, r }) => many(12, (_, k) => { const a = k * TAU, R = 150 + r() * 70; return piece(r, 'art', 20 + r() * 10, (t) => { const q = 1 - t * t; return { x: x + Math.cos(a + t * 2.4) * R * q, y: y + Math.sin(a + t * 2.4) * R * q, r: t * 500, s: 0.3 + q * 0.8, o: Math.min(1, t * 5, (1 - t) * 12) }; }); }) },
  rocket: { ms: 1000, pieces: ({ x, y, r }) => { const wob = 14 + r() * 20, rise = y + 90; const at = (t: number): [number, number] => [x + Math.sin(t * 9) * wob * t, y - rise * t * t * (0.4 + 0.6 * t)]; return [piece(r, 'label', 40, (t) => { const [a, b] = at(t); return { x: a, y: b, r: Math.cos(t * 9) * 14, s: 1.1, o: fade(t, 0.85) }; }), ...many(9, (i) => piece(r, 'dot', 7 + r() * 9, (t) => { const lag = 0.04 + i * 0.045, q = Math.max(0, t - lag), [a, b] = at(q); return { x: a + (r() - 0.5) * 2, y: b + 24, s: q ? 1 - i * 0.07 : 0, o: q ? fade(t, 0.5) * 0.8 : 0 }; }))]; } },
  twins: { ms: 800, pieces: ({ x, y, r }) => { const n = 4 + Math.floor(r() * 4), a0 = r() * TAU, d = 120 + r() * 80; return many(n, (_, k) => piece(r, 'label', 34, (t) => ({ x: x + Math.cos(a0 + k * TAU) * d * t, y: y + Math.sin(a0 + k * TAU) * d * t, r: t * 360, s: 1.2 - t * 0.6, o: fade(t, 0.5) }))); } },
  bouncer: { ms: 1500, pieces: ({ x, y, W, H, r }) => { const vx = (r() < 0.5 ? -1 : 1) * (240 + r() * 200), floor = Math.min(H - 20, y + 60); return [piece(r, 'label', 46, (t) => { let px = x + vx * t; const span = W - 40; px = ((px - 20) % (2 * span) + 2 * span) % (2 * span); px = 20 + (px > span ? 2 * span - px : px); const hop = Math.abs(Math.cos(t * Math.PI * 3.5)) * (190 * (1 - t) + 20); return { x: px, y: floor - hop, r: t * vx * 1.6, s: 1, o: fade(t, 0.85) }; })]; } },
  rain: { ms: 1250, pieces: ({ x, W, H, r }) => many(13, () => { const px = Math.max(10, Math.min(W - 10, x + (r() - 0.5) * W * 0.9)), wait = r() * 0.35, far = H * (0.5 + r() * 0.45), sway = r() * 30; return piece(r, 'art', 16 + r() * 16, (t) => { const q = Math.max(0, t - wait) / (1 - wait); return { x: px + Math.sin(q * 7) * sway, y: -30 + far * q, r: q * 260, s: 1, o: q ? fade(q, 0.8) : 0 }; }); }) },
  snake: { ms: 1300, pieces: ({ y, W, r }) => { const left = r() < 0.5, amp = 22 + r() * 40, cy = y - 20; return many(9, (i) => piece(r, 'art', 26 - i * 1.4, (t) => { const q = t * 1.35 - i * 0.04, px = left ? -30 + (W + 60) * q : W + 30 - (W + 60) * q; return { x: px, y: cy + Math.sin(q * 13) * amp, r: Math.cos(q * 13) * 40, s: 1, o: q > 0 && q < 1.05 ? fade(t, 0.92) : 0 }; })); } },
  strand: { ms: 720, pieces: ({ x, y, W, r }) => { const tx = r() * W, ty = 60 + r() * 110, a = Math.atan2(ty - y, tx - x), L = Math.hypot(tx - x, ty - y); return [piece(r, 'line', L, (t) => { const q = t < 0.3 ? t / 0.3 : 1, out = t < 0.55 ? 0 : (t - 0.55) / 0.45; return { x: x + Math.cos(a) * (L * q) / 2, y: y + Math.sin(a) * (L * q) / 2, r: (a * 180) / Math.PI, s: q, o: 1 - out }; }), piece(r, 'art', 38, (t) => { const q = t < 0.3 ? t / 0.3 : 1; return { x: x + Math.cos(a) * L * q, y: y + Math.sin(a) * L * q, r: q * 200, s: t < 0.3 ? 0.5 : 1 + Math.sin((t - 0.3) * 9) * 0.25, o: fade(t, 0.65) }; })]; } },
  giant: { ms: 620, pieces: ({ x, y, W, H, r }) => { const d = r() < 0.5; return [piece(r, d ? 'label' : 'art', 230, (t) => ({ x: x + (W / 2 - x) * t, y: y + (H * 0.38 - y) * t, r: (r() - 0.5) * 2 + t * 24 - 12, s: 0.12 + t * 1.15, o: (1 - t) * 0.75 }))]; } },
  shrapnel: { ms: 820, pieces: ({ x, y, w, r }) => many(14, (i) => { const gx = ((i % 5) / 4 - 0.5) * w, gy = (Math.floor(i / 5) / 2 - 0.5) * 34, vx = gx * 5 + (r() - 0.5) * 80, vy = gy * 4 - 160 - r() * 120, spin = r() * 700 - 350; return piece(r, 'chip', 9 + r() * 8, (t) => ({ x: x + gx + vx * t, y: y + gy + vy * t + 520 * t * t, r: spin * t, s: 1, o: fade(t, 0.75) })); }) },
  halo: { ms: 900, pieces: ({ x, y, r }) => { const n = 10; return many(n, (_, k) => piece(r, 'dot', 11, (t) => { const a = k * TAU + t * 3, R = 34 + Math.sin(t * Math.PI) * 46; return { x: x + Math.cos(a) * R, y: y + Math.sin(a) * R, s: 0.6 + Math.sin(t * 6 + k * TAU) * 0.4, o: Math.sin(t * Math.PI) }; })); } },
  chorus: { ms: 980, pieces: ({ x, y, W, r }) => many(3, (i) => { const cx = Math.max(60, Math.min(W - 60, x + (i - 1) * 86 + (r() - 0.5) * 30)), cy = y - 46 - r() * 90, wait = i * 0.12, lean = r() * 40 - 20; return piece(r, 'word', 24, (t) => { const q = Math.max(0, t - wait) / (1 - wait); return { x: cx, y: cy - q * 26, r: lean, s: q ? Math.min(1, q / 0.15) : 0, o: fade(q, 0.65) }; }); }) },
  pendulum: { ms: 1200, pieces: ({ x, y, r }) => { const L = 90 + r() * 50, amp = 1.1 + r() * 0.4; return [piece(r, 'label', 42, (t) => { const a = Math.cos(t * 11) * amp * (1 - t * 0.5); return { x: x + Math.sin(a) * L, y: y - L + Math.cos(a) * L * 0.9, r: (-a * 180) / Math.PI, s: 1.1, o: fade(t, 0.8) }; })]; } },
};

/** "#123" is made to order. "rocket#123" is one of the specials above going off together with number 123. */
export function burstOf(kind: string): Burst | undefined {
  const [name, n] = kind.split('#'), special = name ? BURSTS[name] : undefined, made = n ? makeBurst(Number(n)) : undefined;
  if (!special || !made) return special ?? made;
  return { ms: Math.max(special.ms, made.ms), pieces: (s) => [...special.pieces(s), ...made.pieces(s).slice(0, 9)] };
}

/** Sample a path into the key-framed arrays Animated wants. */
export const SAMPLES = 18;
export function sample(p: Piece) {
  const at = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES), f = at.map(p.path);
  const deg = (v: number) => `${v.toFixed(1)}deg`;
  return { at, x: f.map((q) => q.x), y: f.map((q) => q.y), r: f.map((q) => deg(q.r ?? 0)), s: f.map((q) => Math.max(0.001, q.s ?? 1)), o: f.map((q) => Math.max(0, Math.min(1, q.o ?? 1))) };
}
