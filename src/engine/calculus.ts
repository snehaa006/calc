import { CalcError, Node, bin, neg, num, substitute, vr } from './parse';
import { Env, compile } from './real';
import { F0, Frac, evalExact, fadd, fdiv, fmul, fneg, fnum, frac, fracNode, isZero, recognize } from './exact';
import { diff, simplify } from './symbolic';

export type Side = 'both' | 'left' | 'right';

/** Extrapolate g(h) to h → 0. */
function settle(g: (h: number) => number): number {
  let row: number[] = [], best = NaN, err = Infinity;
  for (let i = 0, h = 0.1; i < 16; i++, h /= 2) {
    const next = [g(h)];
    if (!isFinite(next[0])) { if (Math.abs(next[0]) === Infinity) return next[0]; row = []; continue; }
    for (let j = 1; j <= row.length; j++) next.push(next[j - 1] + (next[j - 1] - row[j - 1]) / (2 ** j - 1));
    if (row.length) {
      const e = Math.max(Math.abs(next[next.length - 1] - next[next.length - 2]), Math.abs(next[next.length - 1] - row[row.length - 1]));
      if (e < err) { err = e; best = next[next.length - 1]; }
    }
    row = next;
  }
  // Growing without bound?
  const far = [1e-2, 1e-4, 1e-6, 1e-8].map(g);
  const grows = far.every((y, i) => isFinite(y) && (!i || (Math.sign(y) === Math.sign(far[0]) && Math.abs(y) > Math.abs(far[i - 1]) + 0.5)));
  if (grows && Math.abs(far[3]) > 15) return Math.sign(far[3]) * Infinity;
  if (err < 1e-6 * Math.max(1, Math.abs(best))) return best;
  // Slow but steady settling, such as √h or h·ln h.
  const slow = [1e-9, 1e-11, 1e-13].map(g);
  if (slow.every(isFinite) && Math.abs(slow[2] - slow[1]) < 1e-5 && Math.abs(slow[1] - slow[0]) < 1e-3) return Math.abs(slow[2]) < 1e-5 ? 0 : Number(slow[2].toPrecision(5));
  return NaN;
}
const clean = (x: number) => { if (!isFinite(x)) return x; const r = Number(x.toPrecision(9)); return Math.abs(x) < 1e-9 ? 0 : Math.abs(r - x) < 1e-8 * Math.max(1, Math.abs(x)) && String(r).length < 8 ? r : x; };

export function limit(node: Node, v: string, at: number, side: Side, env: Env): { left: number; right: number; value: number } {
  const g = compile(node, env);
  const f = (x: number) => g({ [v]: x });
  if (!isFinite(at)) {
    const y = clean(settle((h) => f(at > 0 ? 1 / h : -1 / h)));
    return { left: y, right: y, value: y };
  }
  const here = f(at);
  const pick = (s: number) => {
    const near = f(at + s * 1e-9);
    if (isFinite(here) && Math.abs(near - here) < 1e-6 * Math.max(1, Math.abs(here))) return here;
    return clean(settle((h) => f(at + s * h)));
  };
  const left = side === 'right' ? NaN : pick(-1), right = side === 'left' ? NaN : pick(1);
  const same = left === right || Math.abs(left - right) < 1e-6 * Math.max(1, Math.abs(left));
  return { left, right, value: side === 'left' ? left : side === 'right' ? right : same ? left : NaN };
}

/** A series coefficient: exact when it can be, otherwise a decimal. */
type Coef = Frac | number;
const val = (c: Coef) => (typeof c === 'number' ? c : fnum(c));
const nil = (c: Coef) => (typeof c === 'number' ? Math.abs(c) < 1e-12 : isZero(c));
const both = (a: Coef, b: Coef, f: (a: Frac, b: Frac) => Frac, g: (a: number, b: number) => number): Coef => (typeof a !== 'number' && typeof b !== 'number' ? f(a, b) : g(val(a), val(b)));

function coefficientsAt(node: Node, v: string, a: Node, order: number, env: Env): { exact: Coef[]; nodes: Node[] } {
  const exact: Coef[] = [], nodes: Node[] = [];
  let d = node, f = 1;
  for (let k = 0; k <= order; k++) {
    if (k) { d = diff(d, v, env.angle); f *= k; }
    const here = simplify(substitute(d, { [v]: a }));
    const e = evalExact(here);
    if (e) { exact.push(fdiv(e, frac(f))); nodes.push(fracNode(fdiv(e, frac(f)))); continue; }
    const y = compile(here, env)({});
    if (!isFinite(y)) throw new CalcError('No value here');
    exact.push(y / f);
    nodes.push(Math.abs(y) < 1e-13 ? num(0) : simplify(bin('/', recognize(y) ?? here, num(f))));
  }
  return { exact, nodes };
}

export function taylor(node: Node, v: string, at: Node, order: number, env: Env): Node {
  const a = simplify(at), f = simplify(node);
  const shift = a.t === 'num' && a.v === 0 ? vr(v) : simplify(bin('-', vr(v), a));
  let cs: Node[] | null = null;
  try { cs = coefficientsAt(f, v, a, order, env).nodes; } catch {
    // sin(x)/x has a gap at 0 but still has a series: divide the two series instead.
    const minus = f.t === 'neg', q = f.t === 'neg' ? f.a : f;
    if (q.t === 'bin' && q.op === '/') {
      try {
        const extra = order + 4;
        const t = coefficientsAt(q.a, v, a, extra, env).exact, b = coefficientsAt(q.b, v, a, extra, env).exact;
        const lead = b.findIndex((c) => !nil(c));
        if (lead > 0 && lead <= 4 && t.slice(0, lead).every(nil)) {
          const T = t.slice(lead), B = b.slice(lead), out: Coef[] = [];
          for (let k = 0; k <= order; k++) {
            let s: Coef = T[k] ?? F0;
            for (let j = 0; j < k; j++) s = both(s, both(out[j], B[k - j] ?? F0, fmul, (x, y) => x * y), (x, y) => fadd(x, fneg(y)), (x, y) => x - y);
            out.push(both(s, B[0], fdiv, (x, y) => x / y));
          }
          cs = out.map((c) => { const n = nil(c) ? num(0) : typeof c === 'number' ? recognize(c) ?? num(Number(c.toPrecision(8))) : fracNode(c); return minus ? simplify(neg(n)) : n; });
        }
      } catch { /* no series this way either */ }
    }
  }
  if (!cs) throw new CalcError(`This function has no series there. Try another centre for ${v}`);
  // Series read upwards, so join the terms in order instead of simplifying the whole.
  const terms = cs.map((c, k) => simplify(bin('*', c, k ? bin('^', shift, num(k)) : num(1)))).filter((t) => !(t.t === 'num' && t.v === 0));
  return terms.length ? terms.slice(1).reduce((s, t) => (t.t === 'neg' ? bin('-', s, t.a) : bin('+', s, t)), terms[0]) : num(0);
}
