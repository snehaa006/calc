/** Outlines worked out from seeds: key shapes in a stretchy 100×100 box, and heads. */
import { stream } from './genes';
import type { Buddy, Shape } from './theme';

type Point = [number, number];
const TAU = Math.PI * 2;
const trace = (p: Point[]) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
/** A squared-off circle: 2 is round, 5 is nearly a square, 1 is a diamond. */
const squircle = (a: number, e: number): Point => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** (2 / e), Math.sign(s) * Math.abs(s) ** (2 / e)]; };

/** Shapes that need drawing. The rest are plain boxes with rounded corners. */
export const DRAWN: readonly Shape[] = ['hex', 'gem', 'slant', 'arch', 'blob', 'wave', 'morph'];

const kept = new Map<string, string>();
/** `cut` is the look's own seed, so one look's hexagons are not another's. `id` lets hand-made shapes wobble from key to key. */
export function keyPath(shape: Shape, cut: number, id: string): string {
  const name = `${shape}${cut}${shape === 'blob' ? id : ''}`, had = kept.get(name);
  if (had) return had;
  const r = stream(`${shape}${cut}`), q = r();
  let d = '';
  switch (shape) {
    case 'hex': { const p = 6 + q * 9; d = `M${p} 0H${100 - p}L100 50L${100 - p} 100H${p}L0 50Z`; break; }
    case 'gem': { const c = 9 + q * 9, v = 18 + r() * 20, o = r() < 0.4 ? 0 : 1; d = `M${c} 0H${100 - c * o}L100 ${v * o}V${100 - v}L${100 - c} 100H${c * o}L0 ${100 - v * o}V${v}Z`; break; }
    case 'slant': { const s = 5 + q * 9; d = r() < 0.5 ? `M${s + 4} 0H96Q100 0 99 8L${100 - s} 92Q${99 - s} 100 ${95 - s} 100H4Q0 100 1 92L${s} 8Q${s + 1} 0 ${s + 4} 0Z` : `M4 0H${96 - s}Q${100 - s} 0 ${100 - s} 8L99 92Q100 100 96 100H${s + 4}Q${s} 100 ${s} 92L1 8Q0 0 4 0Z`; break; }
    case 'arch': { const k = 38 + q * 26, lip = 4 + r() * 12; d = r() < 0.75 ? `M0 ${100 - lip}V${k}C0 ${k * 0.3} 18 0 50 0S100 ${k * 0.3} 100 ${k}V${100 - lip}Q100 100 ${100 - lip / 2} 100H${lip / 2}Q0 100 0 ${100 - lip}Z` : `M0 ${lip}V${100 - k}C0 ${100 - k * 0.3} 18 100 50 100S100 ${100 - k * 0.3} 100 ${100 - k}V${lip}Q100 0 ${100 - lip / 2} 0H${lip / 2}Q0 0 0 ${lip}Z`; break; }
    case 'wave': { const n = 2 + Math.floor(q * 3), a = 5 + r() * 5, top: Point[] = [], low: Point[] = []; for (let i = 0; i <= 36; i++) { const k = i / 36, y = a * (1 - Math.cos(k * n * TAU)) / 2; top.push([k * 100, y]); low.unshift([k * 100, 100 - a + y]); } d = trace([...top, ...low]); break; }
    case 'blob': { const own = stream(`${cut}${id}`), w = [own(), own(), own()], e = 3 + q * 2; d = trace(Array.from({ length: 44 }, (_, i) => { const a = (i / 44) * TAU, k = 0.93 + 0.045 * Math.sin(2 * a + w[0] * 6) + 0.025 * Math.sin(3 * a + w[1] * 6), [x, y] = squircle(a, e); return [50 + 50 * x * k, 50 + 50 * y * k]; })); break; }
    default: {
      // Scallops, petals, gears and gentle bumps, all from one rule with a few numbers in it.
      const e = 2.6 + q * 4, n = 5 + Math.floor(r() * 12), deep = 0.05 + r() * 0.1, kind = Math.floor(r() * 4), off = r() * TAU;
      d = trace(Array.from({ length: 96 }, (_, i) => { const a = (i / 96) * TAU, f = kind === 0 ? (1 - Math.cos(n * a + off)) / 2 : kind === 1 ? 1 - Math.abs(Math.sin((n * a) / 2 + off)) : kind === 2 ? (Math.sin(n * a + off) > 0 ? 1 : 0) : Math.abs(((((n * a + off) / TAU) % 1) + 1) % 1 - 0.5) * 2, k = 1 - deep * f, [x, y] = squircle(a, e); return [50 + 50 * x * k, 50 + 50 * y * k]; }));
    }
  }
  if (kept.size > 600) kept.clear();
  kept.set(name, d);
  return d;
}

export type Head = { points: Point[]; path: string; top: number; wide: number; eyeX: number; eyeY: number; eyeR: number; mouthY: number };
const heads = new Map<string, Head>();
/** A made-up head on a 100×100 grid, with the places its features go. */
export function headOf(kind: Buddy, mould: number): Head {
  const name = `${kind}${mould}`, had = heads.get(name);
  if (had) return had;
  const r = stream(`${kind}|${mould}`), fat = 0.92 + r() * 0.16, tall = 0.92 + r() * 0.16, lump = [2, 3, 4, 5].map((k) => [k, (r() - 0.5) * (0.3 / k), r() * TAU]), own = 1.8 + r() * 2.4, e = ({ square: 5, bun: 2.5, diamond: 1.35, pumpkin: 2.3, ghost: 2.6, morph: own } as Record<string, number>)[kind] ?? 2;
  const points = Array.from({ length: 72 }, (_, i): Point => {
    const a = (i / 72) * TAU - Math.PI / 2; let [x, y] = squircle(a, e);
    if (kind === 'egg') x *= 0.88 + 0.12 * y;
    if (kind === 'drop') x *= y < 0 ? 1 - 0.55 * -y : 1;
    if (kind === 'bean') { x = x * 0.84 + 0.2 * Math.cos(y * 1.7) - 0.1; }
    if (kind === 'pumpkin') { const k = 1 - 0.09 * Math.abs(Math.sin(3.5 * (a + Math.PI / 2))); x *= k * 1.08; y *= k * 0.92; }
    if (kind === 'bun') { y = y > 0 ? y * 0.62 : y * 0.95; x *= 1.08; }
    if (kind === 'ghost' && y > 0) { x = Math.sign(x) * Math.min(1, Math.abs(x) * 1.0 + 0.1 * y); y = y * 0.9 + 0.12 * Math.sin(x * 9.4) * Math.min(1, y * 3); }
    if (kind === 'morph') { const k = 1 + lump.reduce((q, [n, amp, at]) => q + amp * Math.sin(n * a + at), 0); x *= k; y *= k; }
    return [50 + 36 * fat * x, 57 + 34 * tall * y];
  });
  const top = Math.min(...points.map((p) => p[1])), wide = Math.max(...points.map((p) => p[0])) - 50;
  const head = { points, path: trace(points), top, wide, eyeX: 10.5 + r() * 5, eyeY: (kind === 'drop' ? 58 : kind === 'bun' ? 47 : 48) + r() * 6, eyeR: 6.5 + r() * 3.5, mouthY: (kind === 'bun' ? 64 : 71) + r() * 4 };
  if (heads.size > 400) heads.clear();
  heads.set(name, head);
  return head;
}
