/** Compiles a syntax tree into a fast real-number function. NaN means "no real value here". */
import { CalcError, CONSTANTS, FnDef, Node, freeVars, inlineFns } from './parse';
import { diff } from './symbolic';

export type Angle = 'deg' | 'rad' | 'grad';
export type Env = { angle: Angle; vars: Record<string, number>; fns: Record<string, FnDef> };
export type Scope = Record<string, number>;
export type Real = (s: Scope) => number;

export const RAD: Record<Angle, number> = { deg: Math.PI / 180, rad: 1, grad: Math.PI / 200 };
const QUARTER: Record<Angle, number> = { deg: 90, rad: Math.PI / 2, grad: 100 };

/** sin and cos that land exactly on 0, ½ and 1 where they should. */
export function sinIn(x: number, angle: Angle): number {
  if (!isFinite(x)) return NaN;
  if (angle === 'rad') {
    const r = Math.sin(x);
    return Math.abs(x) > 1 && Math.abs(r) < 4e-16 * Math.abs(x) ? 0 : r;
  }
  const full = 4 * QUARTER[angle];
  let r = x % full;
  if (r < 0) r += full;
  if (r % (full / 2) === 0) return 0;
  if (r * 12 === full || r * 12 === 5 * full) return 0.5;
  if (r * 12 === 7 * full || r * 12 === 11 * full) return -0.5;
  return Math.sin(r * RAD[angle]);
}
export function cosIn(x: number, angle: Angle): number {
  if (angle !== 'rad') return sinIn(x + QUARTER[angle], angle);
  const r = Math.cos(x);
  return Math.abs(r) < 4e-16 * Math.max(1, Math.abs(x)) ? 0 : r;
}
export function tanIn(x: number, angle: Angle): number {
  const c = cosIn(x, angle);
  if (c === 0) return NaN;
  if (angle === 'rad') return sinIn(x, angle) === 0 ? 0 : Math.tan(x);
  const q = QUARTER[angle] / 2;
  if (Number.isInteger(x / q)) return Math.round(x / q) % 2 === 0 ? 0 : ((((x / q) % 4) + 4) % 4 === 1 ? 1 : -1);
  return Math.tan(x * RAD[angle]);
}

const LG = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
export function gamma(x: number): number {
  if (Number.isInteger(x)) {
    if (x <= 0) return NaN;
    if (x > 171) return Infinity;
    let r = 1;
    for (let i = 2; i < x; i++) r *= i;
    return r;
  }
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
  if (x > 171.7) return Infinity;
  const y = x - 1;
  let a = LG[0];
  const t = y + 7.5;
  for (let i = 1; i < 9; i++) a += LG[i] / (y + i);
  return Math.sqrt(2 * Math.PI) * Math.pow(t, (y + 0.5) / 2) * Math.exp(-t) * Math.pow(t, (y + 0.5) / 2) * a;
}

export function erf(x: number): number {
  const a = Math.abs(x);
  if (a > 6) return Math.sign(x);
  if (a < 2.5) {
    let term = a, total = a;
    for (let n = 1; n < 120 && Math.abs(term) > 1e-17; n++) {
      term *= (-a * a) / n;
      total += term / (2 * n + 1);
    }
    return (Math.sign(x) * 2 * total) / Math.sqrt(Math.PI);
  }
  // Continued fraction for the tail.
  let f = 0;
  for (let k = 80; k > 0; k--) f = (k / 2) / (a + f);
  return Math.sign(x) * (1 - Math.exp(-a * a) / ((a + f) * Math.sqrt(Math.PI)));
}

const gcd2 = (a: number, b: number): number => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const whole = (xs: number[]) => xs.every((x) => Number.isInteger(x) && Math.abs(x) <= Number.MAX_SAFE_INTEGER);

export function nCr(n: number, r: number): number {
  if (!whole([n, r]) || r < 0 || n < 0) return NaN;
  if (r > n) return 0;
  r = Math.min(r, n - r);
  let out = 1;
  for (let i = 1; i <= r; i++) out = (out * (n - r + i)) / i;
  return out < 9e15 ? Math.round(out) : out;
}
function nPr(n: number, r: number): number {
  if (!whole([n, r]) || r < 0 || n < 0) return NaN;
  let out = 1;
  for (let i = 0; i < r && out !== 0; i++) out *= n - i;
  return out;
}

/** p/q with a small odd q, so (−8)^(1/3) is −2. */
function oddRoot(b: number): { p: number; q: number } | null {
  for (let q = 3; q <= 99; q += 2) {
    const p = b * q;
    if (Math.abs(p - Math.round(p)) < 1e-12 * q) return { p: Math.round(p), q };
  }
  return null;
}
export function realPow(a: number, b: number): number {
  if (a < 0 && !Number.isInteger(b)) {
    const f = oddRoot(b);
    if (!f) return NaN;
    const r = realPow(realRoot(f.q, -a), Math.abs(f.p));
    const s = f.p % 2 === 0 ? r : -r;
    return f.p < 0 ? 1 / s : s;
  }
  if (a === 0 && b === 0) return NaN;
  if (b === 0.5) return Math.sqrt(a);
  return Math.pow(a, b);
}
export function realRoot(n: number, x: number): number {
  if (n === 0) return NaN;
  if (n === 2) return Math.sqrt(x);
  if (n === 3) return Math.cbrt(x);
  if (x < 0) return Number.isInteger(n) && n % 2 !== 0 ? -realRoot(n, -x) : NaN;
  const r = Math.pow(x, 1 / n);
  const k = Math.round(r);
  return Number.isInteger(n) && Math.pow(k, n) === x ? k : r;
}

const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

type Impl = (a: number[], angle: Angle) => number;
export const REAL: Record<string, Impl> = {
  sin: ([x], g) => sinIn(x, g), cos: ([x], g) => cosIn(x, g), tan: ([x], g) => tanIn(x, g),
  csc: ([x], g) => 1 / nz(sinIn(x, g)), sec: ([x], g) => 1 / nz(cosIn(x, g)), cot: ([x], g) => cosIn(x, g) / nz(sinIn(x, g)),
  asin: ([x], g) => snap(Math.asin(x) / RAD[g], g), acos: ([x], g) => snap(Math.acos(x) / RAD[g], g), atan: ([x], g) => snap(Math.atan(x) / RAD[g], g),
  sinh: ([x]) => Math.sinh(x), cosh: ([x]) => Math.cosh(x), tanh: ([x]) => Math.tanh(x),
  asinh: ([x]) => Math.asinh(x), acosh: ([x]) => Math.acosh(x), atanh: ([x]) => (Math.abs(x) === 1 ? NaN : Math.atanh(x)),
  sqrt: ([x]) => Math.sqrt(x), cbrt: ([x]) => Math.cbrt(x), root: ([n, x]) => realRoot(n, x),
  ln: ([x]) => (x === 0 ? NaN : Math.log(x)), log: ([x]) => (x === 0 ? NaN : Math.log10(x)),
  logb: ([b, x]) => (b <= 0 || b === 1 || x === 0 ? NaN : b === 2 ? Math.log2(x) : b === 10 ? Math.log10(x) : Math.log(x) / Math.log(b)),
  exp: ([x]) => Math.exp(x), abs: ([x]) => Math.abs(x), sign: ([x]) => Math.sign(x),
  floor: ([x]) => Math.floor(x), ceil: ([x]) => Math.ceil(x),
  round: ([x, d = 0]) => { const k = 10 ** Math.round(d); return (Math.sign(x) * Math.round(Math.abs(x) * k * (1 + 1e-15))) / k; },
  gcd: (a) => (whole(a) ? a.reduce(gcd2) && Math.abs(a.reduce(gcd2)) : NaN),
  lcm: (a) => (whole(a) ? a.reduce((x, y) => (x && y ? Math.abs((x / gcd2(x, y)) * y) : 0)) : NaN),
  mod: ([a, b]) => (b === 0 ? NaN : a - b * Math.floor(a / b)),
  nCr: ([n, r]) => nCr(n, r), nPr: ([n, r]) => nPr(n, r),
  min: (a) => Math.min(...a), max: (a) => Math.max(...a), mean,
  median: (a) => { const s = sorted(a), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; },
  stdev: (a) => { const m = mean(a); return Math.sqrt(a.reduce((t, x) => t + (x - m) ** 2, 0) / (a.length - 1)); },
  re: ([x]) => x, im: () => 0, conj: ([x]) => x, arg: ([x], g) => (x < 0 ? Math.PI / RAD[g] : 0),
  rand: () => Math.random(), randint: ([a, b]) => Math.floor(Math.random() * (Math.floor(b) - Math.ceil(a) + 1)) + Math.ceil(a),
  gamma: ([x]) => gamma(x), erf: ([x]) => erf(x), fact: ([x]) => gamma(x + 1),
  pct: ([x]) => x / 100, deg: ([x], g) => (x * RAD.deg) / RAD[g],
};
const nz = (x: number) => (x === 0 ? NaN : x);
/** asin(0.5) should be 30°, not 30.000000000000004°. */
const snap = (x: number, g: Angle) => (g === 'rad' ? x : Math.abs(x - Math.round(x)) < 1e-12 ? Math.round(x) : x);

export function compile(node: Node, env: Env): Real {
  return build(Object.keys(env.fns).length ? inlineFns(node, env.fns) : node, env, new Set());
}

function build(n: Node, env: Env, bound: Set<string>): Real {
  switch (n.t) {
    case 'num': { const v = n.v; return () => v; }
    case 'var': {
      const name = n.n;
      if (bound.has(name)) return (s) => s[name];
      if (name in env.vars) { const v = env.vars[name]; return () => v; }
      if (name in CONSTANTS) { const v = CONSTANTS[name]; return () => v; }
      if (name === 'i') return () => NaN;
      return (s) => { const v = s[name]; if (v === undefined) throw new CalcError(`${name} has no value yet`); return v; };
    }
    case 'neg': { const a = build(n.a, env, bound); return (s) => -a(s); }
    case 'bin': {
      const a = build(n.a, env, bound);
      if ((n.op === '+' || n.op === '-') && n.b.t === 'call' && n.b.f === 'pct') {
        // 200 + 10% is 220, like every shop calculator.
        const b = build(n.b.args[0], env, bound);
        return n.op === '+' ? (s) => { const x = a(s); return x + (x * b(s)) / 100; } : (s) => { const x = a(s); return x - (x * b(s)) / 100; };
      }
      if (n.op === '^' && n.b.t === 'num' && n.b.v === 2) return (s) => { const x = a(s); return x * x; };
      const b = build(n.b, env, bound);
      switch (n.op) {
        case '+': return (s) => a(s) + b(s);
        case '-': return (s) => a(s) - b(s);
        case '*': return (s) => a(s) * b(s);
        case '/': return (s) => { const d = b(s); return d === 0 ? NaN : a(s) / d; };
        case '^': return n.a.t === 'var' && n.a.n === 'e' && !bound.has('e') ? (s) => Math.exp(b(s)) : (s) => realPow(a(s), b(s));
      }
    }
    // eslint-disable-next-line no-fallthrough
    case 'call': {
      const impl = REAL[n.f];
      const g = env.angle;
      if (n.args.length === 1) {
        const a = build(n.args[0], env, bound);
        const buf = [0];
        return (s) => { buf[0] = a(s); return buf[0] !== buf[0] ? NaN : impl(buf, g); };
      }
      const args = n.args.map((a) => build(a, env, bound));
      return (s) => { const xs = args.map((a) => a(s)); return xs.some((x) => x !== x) ? NaN : impl(xs, g); };
    }
    case 'cmp': {
      const args = n.args.map((a) => build(a, env, bound));
      return (s) => { const xs = args.map((a) => a(s)); return n.ops.every((op, i) => compare(op, xs[i], xs[i + 1])) ? 1 : 0; };
    }
    case 'cond': {
      const body = build(n.body, env, bound);
      const conds = n.conds.map((c) => build(c, env, bound));
      return (s) => { for (const c of conds) if (!c(s)) return NaN; return body(s); };
    }
    case 'bind': return buildBind(n, env, bound);
    case 'tuple': throw new CalcError('Points like (1, 2) belong on the graph');
    case 'user': throw new CalcError(`${n.f} isn't defined yet`);
  }
}

function buildBind(n: Extract<Node, { t: 'bind' }>, env: Env, bound: Set<string>): Real {
  const inner = new Set(bound).add(n.v);
  const v = n.v;
  if (n.f === 'deriv') {
    let d: Real;
    try {
      d = build(diff(n.body, v, env.angle), env, inner);
    } catch {
      const f = build(n.body, env, inner);
      d = (s) => slope((x) => f({ ...s, [v]: x }), s[v]);
    }
    const at = n.lo ? build(n.lo, env, bound) : build({ t: 'var', n: v }, env, bound);
    return (s) => d({ ...s, [v]: at(s) });
  }
  if (!n.lo || !n.hi) throw new CalcError('This integral needs limits to give a number');
  const lo = build(n.lo, env, bound), hi = build(n.hi, env, bound), f = build(n.body, env, inner);
  if (n.f === 'int') return (s) => { const c: Scope = { ...s }; return integrate((x) => { c[v] = x; return f(c); }, lo(s), hi(s)); };
  return (s) => {
    const a = Math.round(lo(s)), b = Math.round(hi(s));
    if (!isFinite(a) || Number.isNaN(b)) return NaN;
    const c: Scope = { ...s };
    if (b === Infinity) return n.f === 'sum' ? infiniteSum((k) => { c[v] = k; return f(c); }, a) : NaN;
    if (b - a > 2e6) throw new CalcError('That is too many terms. Try fewer than 2 million');
    let out = n.f === 'sum' ? 0 : 1, lost = 0;
    for (let k = a; k <= b; k++) {
      c[v] = k;
      if (n.f === 'prod') out *= f(c);
      else { const y = f(c) - lost, t = out + y; lost = t - out - y; out = t; } // Kahan: keeps long sums exact
    }
    return out;
  };
}

/** Sum to ∞ with Levin-style (epsilon) acceleration; NaN if it doesn't settle. */
function infiniteSum(term: (k: number) => number, from: number): number {
  let total = 0;
  const partial: number[] = [];
  for (let i = 0; i < 4000; i++) {
    const t = term(from + i);
    if (!isFinite(t)) return NaN;
    total += t;
    partial.push(total);
    if (Math.abs(t) < 1e-17 * Math.max(1e-3, Math.abs(total)) && i > 4) return total;
  }
  // Richardson on N = 250·2^k handles 1/n², 1/n⁴ and friends.
  let row = [250, 500, 1000, 2000, 4000].map((N) => partial[N - 1]);
  const last = [row[row.length - 1]];
  for (let j = 1; row.length > 1; j++) {
    row = row.slice(1).map((r, i) => r + (r - row[i]) / (2 ** j - 1));
    last.push(row[row.length - 1]);
  }
  const [a, b] = last.slice(-2);
  return Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)) ? b : NaN;
}

export function slope(f: (x: number) => number, x: number): number {
  let h = 1e-2 * Math.max(1, Math.abs(x));
  let row: number[] = [], best = NaN, err = Infinity;
  for (let i = 0; i < 9; i++, h /= 2) {
    const next = [(f(x + h) - f(x - h)) / (2 * h)];
    for (let j = 1; j <= i; j++) next.push(next[j - 1] + (next[j - 1] - row[j - 1]) / (4 ** j - 1));
    if (i) { const e = Math.abs(next[i] - row[i - 1]); if (e < err) { err = e; best = next[i]; } }
    row = next;
  }
  return best;
}

const GK_X = [0.991455371120813, 0.949107912342759, 0.864864423359769, 0.741531185599394, 0.586087235467691, 0.405845151377397, 0.207784955007898, 0];
const GK_K = [0.022935322010529, 0.063092092629979, 0.104790010322250, 0.140653259715525, 0.169004726639267, 0.190350578064785, 0.204432940075298, 0.209482141084728];
const GK_G = [0, 0.129484966168870, 0, 0.279705391489277, 0, 0.381830050505119, 0, 0.417959183673469];

/** Adaptive Gauss–Kronrod. Infinite limits are folded onto a finite interval. */
export function integrate(f: (x: number) => number, a: number, b: number): number {
  if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
  if (a === b) return 0;
  if (a > b) return -integrate(f, b, a);
  if (a === -Infinity && b === Infinity) return integrate(f, -Infinity, 0) + integrate(f, 0, Infinity);
  if (b === Infinity) return integrate((t) => f(a + t / (1 - t)) / (1 - t) ** 2, 0, 1);
  if (a === -Infinity) return integrate((t) => f(b - t / (1 - t)) / (1 - t) ** 2, 0, 1);
  const rule = (lo: number, hi: number): [number, number] => {
    const c = (lo + hi) / 2, h = (hi - lo) / 2;
    let k = 0, g = 0;
    for (let i = 0; i < 8; i++) {
      const y = i === 7 ? f(c) : f(c - h * GK_X[i]) + f(c + h * GK_X[i]);
      k += GK_K[i] * y;
      g += GK_G[i] * y;
    }
    return [k * h, Math.abs(k - g) * h];
  };
  const parts = [{ lo: a, hi: b, r: rule(a, b) }];
  for (let n = 0; n < 600; n++) {
    const total = parts.reduce((t, q) => t + q.r[0], 0);
    const error = parts.reduce((t, q) => t + q.r[1], 0);
    if (Number.isNaN(total)) return NaN;
    if (error <= Math.max(1e-13, 1e-12 * Math.abs(total))) return total;
    let worst = 0;
    for (let i = 1; i < parts.length; i++) if (parts[i].r[1] > parts[worst].r[1]) worst = i;
    const { lo, hi } = parts[worst];
    const mid = (lo + hi) / 2;
    if (mid <= lo || mid >= hi) break;
    parts.splice(worst, 1, { lo, hi: mid, r: rule(lo, mid) }, { lo: mid, hi, r: rule(mid, hi) });
  }
  const total = parts.reduce((t, q) => t + q.r[0], 0);
  const error = parts.reduce((t, q) => t + q.r[1], 0);
  return error < 1e-6 * Math.max(1, Math.abs(total)) ? total : NaN;
}

export function compare(op: string, a: number, b: number): boolean {
  const near = Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b));
  switch (op) {
    case '=': return near;
    case '<': return a < b && !near;
    case '>': return a > b && !near;
    case '≤': return a <= b || near;
    default: return a >= b || near;
  }
}

export const usesOnly = (n: Node, names: string[]) => [...freeVars(n)].every((v) => names.includes(v));
