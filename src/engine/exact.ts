/** Exact fractions of any size, plus spotting √ and π in decimal answers. */
import { FnDef, Node, bin, call, inlineFns, neg, num, vr } from './parse';

export type Frac = { n: bigint; d: bigint };
const big = (x: number | bigint | string) => BigInt(x);
const Z = big(0), U = big(1), TWO = big(2), TEN = big(10);
const babs = (a: bigint) => (a < Z ? -a : a);
export const bgcd = (a: bigint, b: bigint): bigint => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a; };
/** Whole powers by squaring. (Some bundlers turn a ** b into Math.pow, which rejects BigInt.) */
const bpow = (a: bigint, k: number): bigint => { let out = U; for (let b = a; k > 0; k = Math.floor(k / 2)) { if (k % 2) out *= b; if (k > 1) b *= b; } return out; };
export const frac = (n: bigint | number, d: bigint | number = 1): Frac => {
  let a = big(n), b = big(d);
  if (b < Z) { a = -a; b = -b; }
  const g = bgcd(a, b) || U;
  return { n: a / g, d: b / g };
};
export const F0 = frac(0), F1 = frac(1);
export const fadd = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const fsub = (a: Frac, b: Frac) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const fmul = (a: Frac, b: Frac) => frac(a.n * b.n, a.d * b.d);
export const fdiv = (a: Frac, b: Frac) => frac(a.n * b.d, a.d * b.n);
export const fneg = (a: Frac): Frac => ({ n: -a.n, d: a.d });
export const isZero = (a: Frac) => a.n === Z;
export const isInt = (a: Frac) => a.d === U;
export const feq = (a: Frac, b: Frac) => a.n === b.n && a.d === b.d;
export const fcmp = (a: Frac, b: Frac) => { const x = a.n * b.d - b.n * a.d; return x < Z ? -1 : x > Z ? 1 : 0; };
const bits = (a: bigint) => a.toString(16).length * 4;

export function fnum(a: Frac): number {
  const n = Number(a.n), d = Number(a.d);
  if (isFinite(n) && isFinite(d)) return n / d;
  const shift = big(Math.max(0, Math.min(bits(babs(a.n)), bits(a.d)) - 200));
  return Number(a.n >> shift) / Number(a.d >> shift);
}

export function fpow(a: Frac, k: number): Frac | null {
  if (!Number.isInteger(k)) return null;
  if (k < 0) return isZero(a) ? null : fpow(frac(a.d, a.n), -k);
  if (Math.max(bits(babs(a.n)), bits(a.d)) * k > 40000 && !(a.d === U && babs(a.n) <= U)) return null;
  return { n: bpow(a.n, k), d: bpow(a.d, k) };
}

export function fromDecimal(s: string): Frac | null {
  if (s[0] === '-') { const p = fromDecimal(s.slice(1)); return p && fneg(p); }
  const m = /^(\d*)\.?(\d*)(?:e([-+]?\d+))?$/.exec(s);
  if (!m || (!m[1] && !m[2])) return null;
  const e = Number(m[3] ?? 0) - m[2].length;
  if (Math.abs(e) > 3000) return null;
  const n = big((m[1] + m[2]).replace(/^0+(?=\d)/, '') || "0");
  return e >= 0 ? frac(n * bpow(TEN, e)) : frac(n, bpow(TEN, -e));
}

/** Integer square root; null unless it is a perfect square. */
function isqrt(a: bigint): bigint | null {
  if (a < Z) return null;
  if (a < TWO) return a;
  let x = U << big(Math.ceil(bits(a) / 2) + 1);
  for (;;) { const y = (x + a / x) / TWO; if (y >= x) break; x = y; }
  return x * x === a ? x : null;
}
export function fsqrt(a: Frac): Frac | null {
  const n = isqrt(a.n), d = isqrt(a.d);
  return n === null || d === null ? null : { n, d };
}

const floorDiv = (a: bigint, b: bigint) => { const q = a / b; return a % b !== Z && a < Z !== b < Z ? q - U : q; };

/** Exact rational value of an expression, or null when it isn't one we can keep exact. */
export function evalExact(node: Node, vars: Record<string, Frac> = {}, fns: Record<string, FnDef> = {}): Frac | null {
  let budget = 60000;
  const run = (n: Node, s: Record<string, Frac>): Frac | null => {
    if (--budget < 0) return null;
    switch (n.t) {
      case 'num': return fromDecimal(n.s);
      case 'var': return s[n.n] ?? null;
      case 'neg': { const a = run(n.a, s); return a && fneg(a); }
      case 'bin': {
        const a = run(n.a, s);
        if (!a) return null;
        const pct = n.b.t === 'call' && n.b.f === 'pct' && (n.op === '+' || n.op === '-');
        let b = run(n.b, s);
        if (!b) return null;
        if (pct) b = fmul(a, b);
        if (n.op === '+') return fadd(a, b);
        if (n.op === '-') return fsub(a, b);
        if (n.op === '*') return fmul(a, b);
        if (n.op === '/') return isZero(b) ? null : fdiv(a, b);
        if (isInt(b)) return isZero(a) && isZero(b) ? null : babs(b.n) > big(20000) ? null : fpow(a, Number(b.n));
        if (b.d === TWO) { const r = fsqrt(a); return r && fpow(r, Number(b.n)); }
        return null;
      }
      case 'call': {
        const a = n.args.map((x) => run(x, s));
        if (a.some((x) => !x) || !a.length) return null;
        const [x, y] = a as Frac[];
        const ints = (a as Frac[]).every(isInt);
        switch (n.f) {
          case 'pct': return fmul(x, frac(1, 100));
          case 'abs': return { n: babs(x.n), d: x.d };
          case 'sign': return frac(x.n > Z ? 1 : x.n < Z ? -1 : 0);
          case 'floor': return frac(floorDiv(x.n, x.d));
          case 'ceil': return frac(-floorDiv(-x.n, x.d));
          case 'sqrt': return fsqrt(x);
          case 'root': return ints && y.n > Z && x.n > U && x.n < big(64) ? exactRoot(Number(x.n), y.n) : null;
          case 'cbrt': return ints ? exactRoot(3, x.n) : null;
          case 'mod': return isZero(y) ? null : fsub(x, fmul(y, frac(floorDiv(x.n * y.d, x.d * y.n))));
          case 'min': return (a as Frac[]).reduce((p, q) => (fcmp(p, q) <= 0 ? p : q));
          case 'max': return (a as Frac[]).reduce((p, q) => (fcmp(p, q) >= 0 ? p : q));
          case 'mean': return fdiv((a as Frac[]).reduce(fadd), frac(a.length));
          case 'gcd': return ints ? frac((a as Frac[]).map((q) => q.n).reduce(bgcd)) : null;
          case 'lcm': return ints ? frac((a as Frac[]).map((q) => q.n).reduce((p, q) => (p && q ? babs((p / bgcd(p, q)) * q) : Z))) : null;
          case 'fact': {
            if (!isInt(x) || x.n < Z || x.n > big(3000)) return null;
            return frac(range(2, Number(x.n)));
          }
          case 'nCr': case 'nPr': {
            if (!ints || x.n < Z || y.n < Z || x.n > big(1e9)) return null;
            if (y.n > x.n) return F0;
            const N = Number(x.n);
            let r = Number(y.n);
            if (n.f === 'nCr') r = Math.min(r, N - r);
            if (r > 3000) return null;
            const top = range(N - r + 1, N);
            return n.f === 'nPr' ? frac(top) : frac(top, range(2, r));
          }
        }
        return null;
      }
      case 'bind': {
        if (n.f !== 'sum' && n.f !== 'prod') return null;
        const lo = run(n.lo!, s), hi = run(n.hi!, s);
        if (!lo || !hi || !isInt(lo) || !isInt(hi) || hi.n - lo.n > big(3000)) return null;
        let out = n.f === 'sum' ? F0 : F1;
        for (let k = lo.n; k <= hi.n; k += U) {
          const v = run(n.body, { ...s, [n.v]: frac(k) });
          if (!v) return null;
          out = n.f === 'sum' ? fadd(out, v) : fmul(out, v);
          if (bits(babs(out.n)) > 40000 || bits(out.d) > 4000) return null;
        }
        return out;
      }
      default: return null;
    }
  };
  return run(Object.keys(fns).length ? inlineFns(node, fns) : node, vars);
}

/** Product a·(a+1)…b, split in halves so huge factorials stay quick. */
function range(a: number, b: number): bigint {
  if (a > b) return U;
  if (b - a < 8) { let r = big(a); for (let i = a + 1; i <= b; i++) r *= big(i); return r; }
  const m = (a + b) >> 1;
  return range(a, m) * range(m + 1, b);
}
function exactRoot(k: number, a: bigint): Frac | null {
  const neg = a < Z;
  if (neg && k % 2 === 0) return null;
  const guess = Math.round(Math.pow(Number(babs(a)), 1 / k));
  if (!Number.isSafeInteger(guess)) return null;
  return bpow(big(guess), k) === babs(a) ? frac(neg ? -guess : guess) : null;
}

/** Best p/q for x with q up to maxQ, or null when x isn't that close to one. */
export function rationalize(x: number, maxQ = 1000, tol = 2e-14): [number, number] | null {
  if (!isFinite(x) || Math.abs(x) > 1e9) return null;
  const goal = Math.abs(x);
  let [h0, k0, h1, k1] = [0, 1, 1, 0], r = goal;
  for (let i = 0; i < 24; i++) {
    const a = Math.floor(r + 1e-13);
    [h0, k0, h1, k1] = [h1, k1, a * h1 + h0, a * k1 + k0];
    if (k1 > maxQ) return null;
    if (Math.abs(h1 / k1 - goal) <= tol * Math.max(1, goal)) return [x < 0 ? -h1 : h1, k1];
    r = 1 / (r - a);
    if (!isFinite(r)) return null;
  }
  return null;
}

export function squareFree(n: number): [number, number] {
  let out = 1;
  for (let i = 2; i * i <= n && i < 2000; i++) while (n % (i * i) === 0) { n /= i * i; out *= i; }
  return [out, n];
}

const over = (top: Node, q: number) => (q === 1 ? top : bin('/', top, num(q)));
const signed = (minus: boolean, n: Node) => (minus ? neg(n) : n);
const times = (k: number, n: Node) => (k === 1 ? n : bin('*', num(k), n));

export function fracNode(f: Frac): Node {
  const n: Node = { t: 'num', v: Number(babs(f.n)), s: babs(f.n).toString() };
  const node = f.d === U ? n : bin('/', n, { t: 'num', v: Number(f.d), s: f.d.toString() });
  return signed(f.n < Z, node);
}

/** Recognise a decimal as p/q, pπ/q, p√n/q or a+b√n. */
export function recognize(x: number): Node | null {
  if (!isFinite(x) || x === 0 || Math.abs(x) > 1e6 || Math.abs(x) < 1e-5) return null;
  const minus = x < 0, a = Math.abs(x);
  const r = rationalize(a, 200);
  if (r) return Number.isInteger(a) ? null : signed(minus, over(num(r[0]), r[1]));
  const p = rationalize(a / Math.PI, 360);
  if (p && p[0] <= 5000) return signed(minus, over(times(p[0], vr('π')), p[1]));
  const s = rationalize(a * a, 400, 4e-14);
  if (s && s[0] < 1e7) {
    // √(n/d) = √(n·d)/d
    const [out, inside] = squareFree(s[0] * s[1]);
    const g = gcdn(out, s[1]);
    if (inside < 1000) return signed(minus, over(times(out / g, call('sqrt', num(inside))), s[1] / g));
  }
  for (const n of [2, 3, 5, 6, 7, 10]) {
    for (const [bn, bd] of [[1, 1], [1, 2], [1, 3], [1, 4], [2, 1], [3, 2], [3, 1]]) {
      for (const sg of [1, -1]) {
        const rest = rationalize(x - (sg * bn * Math.sqrt(n)) / bd, 4, 1e-14);
        if (!rest || rest[0] === 0) continue;
        const d = (bd * rest[1]) / gcdn(bd, rest[1]);
        const A = (rest[0] * d) / rest[1], B = (bn * d) / bd;
        const root = times(B, call('sqrt', num(n)));
        return over(A < 0 && sg > 0 ? bin('-', root, num(-A)) : bin(sg > 0 ? '+' : '-', signed(A < 0, num(Math.abs(A))), root), d);
      }
    }
  }
  return null;
}
export const gcdn = (a: number, b: number): number => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
