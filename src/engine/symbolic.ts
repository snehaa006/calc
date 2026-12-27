/** Derivatives, antiderivatives and tidy-up of algebra. */
import { CalcError, CONSTANTS, Node, bin, call, children, freeVars, mapNode, neg, num, substitute, uses, vr } from './parse';
import { F0, F1, Frac, evalExact, fadd, fcmp, fdiv, feq, fmul, fneg, fnum, fpow, frac, fracNode, fsqrt, isInt, isZero, squareFree } from './exact';
import type { Angle } from './real';

const ONE = num(1), TWO = num(2);
export const dependsOn = (n: Node, v: string) => freeVars(n).has(v);

/* ---------- Normal form: a sum of terms, each a coefficient times base^exponent factors ---------- */

type Factor = { base: Node; exp: Node };
type Term = { c: Frac; f: Map<string, Factor> };
type Sum = Map<string, Term>;

export function key(n: Node): string {
  switch (n.t) {
    case 'num': return n.s;
    case 'var': return n.n;
    case 'neg': return `-(${key(n.a)})`;
    case 'bin': return `(${key(n.a)}${n.op}${key(n.b)})`;
    case 'call': case 'user': return `${n.f}(${n.args.map(key).join(',')})`;
    default: return `${n.t}(${children(n).map(key).join(',')})`;
  }
}
const termKey = (t: Term) => [...t.f].map(([k, f]) => `${k}^${key(f.exp)}`).sort().join('·');
const constant = (c: Frac): Sum => { const t: Term = { c, f: new Map() }; return isZero(c) ? new Map() : new Map([['', t]]); };
const asConst = (s: Sum): Frac | null => (s.size === 0 ? F0 : s.size === 1 && s.has('') ? s.get('')!.c : null);

function addTo(out: Sum, t: Term, k = F1) {
  const id = termKey(t), prev = out.get(id), c = fadd(prev?.c ?? F0, fmul(t.c, k));
  if (isZero(c)) out.delete(id);
  else out.set(id, { c, f: t.f });
}
const addSum = (a: Sum, b: Sum, k = F1): Sum => { const out = new Map(a); b.forEach((t) => addTo(out, t, k)); return out; };

function putFactor(f: Map<string, Factor>, base: Node, exp: Node) {
  const id = key(base), prev = f.get(id);
  const e = prev ? simplify(bin('+', prev.exp, exp)) : exp;
  if (e.t === 'num' && e.v === 0) f.delete(id);
  else f.set(id, { base, exp: e });
}
function mulTerm(a: Term, b: Term): Term {
  const t: Term = { c: fmul(a.c, b.c), f: new Map(a.f) };
  b.f.forEach((x) => putFactor(t.f, x.base, x.exp));
  // √2·√2 collapses to 2
  for (const [id, x] of t.f) {
    const base = evalExact(x.base), e = evalExact(x.exp);
    if (base && e && isInt(e)) { const p = fpow(base, Number(e.n)); if (p) { t.c = fmul(t.c, p); t.f.delete(id); } }
  }
  return t;
}
function mulSum(a: Sum, b: Sum): Sum {
  const out: Sum = new Map();
  a.forEach((x) => b.forEach((y) => addTo(out, mulTerm(x, y))));
  return out;
}
const atom = (base: Node, exp: Node = ONE): Sum => {
  const t: Term = { c: F1, f: new Map([[key(base), { base, exp }]]) };
  return new Map([[termKey(t), t]]);
};

function powSum(base: Sum, exp: Node, expand: boolean): Sum {
  const e = evalExact(exp), c = asConst(base);
  if (e && isZero(e)) return constant(F1);
  if (e && isInt(e) && c) { const p = fpow(c, Number(e.n)); if (p) return constant(p); }
  if (base.size === 1) {
    const [t] = base.values();
    // A single product: push the power onto every factor when that is safe.
    const safe = e && isInt(e);
    if (safe) {
      const p = fpow(t.c, Number(e.n));
      if (p) {
        const out: Term = { c: p, f: new Map() };
        t.f.forEach((x) => putFactor(out.f, x.base, simplify(bin('*', x.exp, exp))));
        return new Map([[termKey(out), out]]);
      }
    }
    if (e && c && fcmp(c, F0) > 0 && e.d === BigInt(2)) {
      const whole = fsqrt(c);
      if (whole) { const p = fpow(whole, Number(e.n)); if (p) return constant(p); }
      const n = Number(c.n * c.d);
      if (feq(e, frac(1, 2)) && n < 1e12) {
        const [out, inside] = squareFree(n);
        return mulSum(constant(fdiv(frac(out), frac(c.d))), atom(num(inside), exp));
      }
      if (feq(e, frac(-1, 2)) && n < 1e12) {
        const [out, inside] = squareFree(n);
        return mulSum(constant(fdiv(frac(out), fmul(frac(c.n), F1))), atom(num(inside), num(0.5, '0.5')));
      }
    }
    if (!c && t.f.size === 1 && feq(t.c, F1)) {
      // (x^a)^b: safe for e^…, and when a is not an even power hiding a sign.
      const [x] = t.f.values();
      if (x.base.t === 'var' && x.base.n === 'e') return atom(x.base, simplify(bin('*', x.exp, exp)));
    }
  }
  if (expand && e && isInt(e) && e.n > BigInt(1) && e.n <= BigInt(12) && base.size <= 6) {
    let out = base;
    for (let i = 1; i < Number(e.n); i++) out = mulSum(out, base);
    return out;
  }
  return atom(fromSum(base), exp);
}

const half = num(0.5, '0.5');
const EVEN = new Set(['cos', 'cosh', 'abs', 'sec']);
const ODD = new Set(['sin', 'tan', 'sinh', 'tanh', 'asin', 'atan', 'asinh', 'atanh', 'csc', 'cot', 'cbrt']);

function toSum(n: Node, expand: boolean): Sum {
  const exact = evalExact(n);
  if (exact) return constant(exact);
  switch (n.t) {
    case 'neg': return addSum(new Map(), toSum(n.a, expand), frac(-1));
    case 'var': return atom(n);
    case 'bin': {
      if (n.op === '+' || n.op === '-') {
        if (n.b.t === 'call' && n.b.f === 'pct') return toSum(bin('*', n.a, bin(n.op, ONE, bin('/', n.b.args[0], num(100)))), expand);
        return addSum(toSum(n.a, expand), toSum(n.b, expand), frac(n.op === '+' ? 1 : -1));
      }
      if (n.op === '^') {
        const e = simplify(n.b, expand);
        if (n.a.t === 'var' && n.a.n === 'e' && e.t === 'call' && e.f === 'ln') return toSum(e.args[0], expand);
        return powSum(toSum(n.a, expand), e, expand);
      }
      const a = toSum(n.a, expand);
      let b = toSum(n.b, expand);
      if (n.op === '/') {
        const z = asConst(b);
        if (z && isZero(z)) throw new CalcError("Can't divide by zero");
        if (z) return addSum(new Map(), a, fdiv(F1, z));
        b = powSum(b, num(-1), false);
      }
      const ca = asConst(a), cb = asConst(b);
      if (ca) return addSum(new Map(), b, ca);
      if (cb) return addSum(new Map(), a, cb);
      if (expand || (a.size === 1 && b.size === 1)) return mulSum(a, b);
      // Keep brackets as single factors so 2x(x+1)⁵ stays readable.
      return mulSum(a.size === 1 ? a : pack(a), b.size === 1 ? b : pack(b));
    }
    case 'call': {
      const args = n.args.map((a) => simplify(a, expand));
      const [x, y] = args;
      if (n.f === 'sqrt') return powSum(toSum(x, expand), half, false);
      if (n.f === 'exp') return toSum(bin('^', vr('e'), x), expand);
      if (n.f === 'pct') return toSum(bin('/', x, num(100)), expand);
      if (n.f === 'ln') {
        if (x.t === 'var' && x.n === 'e') return constant(F1);
        if (x.t === 'bin' && x.op === '^' && x.a.t === 'var' && x.a.n === 'e') return toSum(x.b, expand);
        if (x.t === 'num' && x.v === 1) return constant(F0);
      }
      if (n.f === 'log' && x.t === 'num' && x.v === 1) return constant(F0);
      if (n.f === 'root' && x.t === 'num') return powSum(toSum(y, expand), bin('/', ONE, x), false);
      if (x && x.t === 'num' && x.v === 0) {
        if (ODD.has(n.f) && n.f !== 'csc' && n.f !== 'cot') return constant(F0);
        if (n.f === 'cos' || n.f === 'cosh' || n.f === 'sec') return constant(F1);
      }
      if (x && args.length === 1 && isNegative(x)) {
        const flipped = simplify(neg(x), expand);
        if (EVEN.has(n.f)) return atom(call(n.f, flipped));
        if (ODD.has(n.f)) return addSum(new Map(), atom(call(n.f, flipped)), frac(-1));
      }
      return atom({ ...n, args });
    }
    default: return atom(mapNode(n, (c) => simplify(c, expand)));
  }
}
const pack = (s: Sum) => {
  // Pull out the common numeric factor so 2x+4 becomes 2·(x+2)
  const cs = [...s.values()].map((t) => t.c);
  let g = cs[0].n < BigInt(0) ? -cs[0].n : cs[0].n;
  for (const c of cs) { let a = g, b = c.n < BigInt(0) ? -c.n : c.n; while (b) [a, b] = [b, a % b]; g = a; }
  if (!cs.every(isInt) || g === BigInt(1)) return atom(fromSum(s));
  const k = frac(g);
  return addSum(new Map(), atom(fromSum(addSum(new Map(), s, fdiv(F1, k)))), k);
};
const isNegative = (n: Node): boolean => n.t === 'neg' || (n.t === 'num' && n.v < 0) || (n.t === 'bin' && (n.op === '*' || n.op === '/') && isNegative(n.a)) || (n.t === 'bin' && (n.op === '+' || n.op === '-') && isNegative(n.a) && (n.op === '-' || isNegative(n.b)));

const degree = (t: Term) => {
  let d = 0;
  t.f.forEach((f) => { const e = evalExact(f.exp); d += f.base.t === 'var' && !(f.base.n in CONSTANTS) ? (e ? fnum(e) : 50) : 0; });
  return d;
};
/** 0 for numbers, then letters, powers, brackets, functions: the order people write them in. */
const rank = (f: Factor) => (f.base.t === 'num' ? 0 : f.base.t === 'var' ? (f.base.n in CONSTANTS ? (f.base.n === 'e' ? 3 : 1) : 2) : f.base.t === 'call' ? 5 : 4);

function fromTerm(t: Term): Node {
  const top: Node[] = [], bottom: Node[] = [];
  const fs = [...t.f.values()].sort((a, b) => rank(a) - rank(b) || (key(a.base) < key(b.base) ? -1 : 1));
  for (const f of fs) {
    const e = evalExact(f.exp);
    const minus = e ? fcmp(e, F0) < 0 : false;
    const m = e && minus ? fneg(e) : e;
    let x: Node;
    if (m && feq(m, F1)) x = f.base;
    else if (m && feq(m, frac(1, 2))) x = call('sqrt', f.base);
    else if (m && m.d === BigInt(2) && m.n < BigInt(8)) x = m.n === BigInt(3) ? bin('*', f.base, call('sqrt', f.base)) : bin('^', f.base, fracNode(m));
    else if (f.base.t === 'call' && m && isInt(m)) x = bin('^', f.base, fracNode(m));
    else x = bin('^', f.base, m ? fracNode(m) : f.exp);
    if (m && m.d === BigInt(2) && m.n === BigInt(3)) (minus ? bottom : top).push(f.base, call('sqrt', f.base));
    else (minus ? bottom : top).push(x);
  }
  const abs = t.c.n < BigInt(0) ? fneg(t.c) : t.c;
  const numr = { t: 'num', v: Number(abs.n), s: abs.n.toString() } as Node;
  if (abs.n !== BigInt(1) || !top.length) top.unshift(numr);
  if (abs.d !== BigInt(1)) bottom.unshift({ t: 'num', v: Number(abs.d), s: abs.d.toString() });
  const prod = (xs: Node[]) => xs.reduce((a, b) => bin('*', a, b));
  const body = bottom.length ? bin('/', prod(top), prod(bottom)) : prod(top);
  return t.c.n < BigInt(0) ? neg(body) : body;
}

function fromSum(s: Sum): Node {
  if (!s.size) return num(0);
  const ts = [...s.values()].sort((a, b) => degree(b) - degree(a));
  const lead = ts.findIndex((t) => t.c.n > BigInt(0));
  if (lead > 0 && degree(ts[0]) === 0) ts.unshift(...ts.splice(lead, 1));
  return ts.slice(1).reduce((a, t) => (t.c.n < BigInt(0) ? bin('-', a, fromTerm({ ...t, c: fneg(t.c) })) : bin('+', a, fromTerm(t))), fromTerm(ts[0]));
}

export function simplify(n: Node, expand = false): Node {
  return fromSum(toSum(n, expand));
}
export const expand = (n: Node) => simplify(n, true);

/* ---------- Derivatives ---------- */

export function diff(n: Node, v: string, angle: Angle = 'rad'): Node {
  return simplify(d(n, v, angle));
}

function d(n: Node, v: string, g: Angle): Node {
  if (n.t !== 'cond' && !dependsOn(n, v)) return num(0);
  const D = (x: Node) => d(x, v, g);
  switch (n.t) {
    case 'var': return ONE;
    case 'neg': return neg(D(n.a));
    case 'cond': return { ...n, body: diff(n.body, v, g) };
    case 'bin': {
      const { a, b } = n;
      switch (n.op) {
        case '+': case '-': return bin(n.op, D(a), D(b));
        case '*': return bin('+', bin('*', D(a), b), bin('*', a, D(b)));
        case '/':
          if (!dependsOn(b, v)) return bin('/', D(a), b);
          return bin('/', bin('-', bin('*', D(a), b), bin('*', a, D(b))), bin('^', b, TWO));
        case '^':
          if (!dependsOn(b, v)) return bin('*', bin('*', b, bin('^', a, simplify(bin('-', b, ONE)))), D(a));
          if (!dependsOn(a, v)) return bin('*', bin('*', n, call('ln', a)), D(b));
          return bin('*', n, bin('+', bin('*', D(b), call('ln', a)), bin('/', bin('*', b, D(a)), a)));
      }
    }
    // eslint-disable-next-line no-fallthrough
    case 'call': {
      const [x, y] = n.args;
      // Degrees mode: d/dx sin(x°) carries a factor of π/180.
      const turn: Node = g === 'rad' ? ONE : bin('/', vr('π'), num(g === 'deg' ? 180 : 200));
      const chain = (outer: Node, inner = x) => bin('*', outer, D(inner));
      const sq = (z: Node) => bin('^', z, TWO);
      switch (n.f) {
        case 'sin': return chain(bin('*', turn, call('cos', x)));
        case 'cos': return chain(neg(bin('*', turn, call('sin', x))));
        case 'tan': return chain(bin('*', turn, sq(call('sec', x))));
        case 'sec': return chain(bin('*', turn, bin('*', call('sec', x), call('tan', x))));
        case 'csc': return chain(neg(bin('*', turn, bin('*', call('csc', x), call('cot', x)))));
        case 'cot': return chain(neg(bin('*', turn, sq(call('csc', x)))));
        case 'asin': return chain(bin('/', ONE, bin('*', turn, call('sqrt', bin('-', ONE, sq(x))))));
        case 'acos': return chain(neg(bin('/', ONE, bin('*', turn, call('sqrt', bin('-', ONE, sq(x)))))));
        case 'atan': return chain(bin('/', ONE, bin('*', turn, bin('+', ONE, sq(x)))));
        case 'sinh': return chain(call('cosh', x));
        case 'cosh': return chain(call('sinh', x));
        case 'tanh': return chain(bin('/', ONE, sq(call('cosh', x))));
        case 'asinh': return chain(bin('/', ONE, call('sqrt', bin('+', sq(x), ONE))));
        case 'acosh': return chain(bin('/', ONE, call('sqrt', bin('-', sq(x), ONE))));
        case 'atanh': return chain(bin('/', ONE, bin('-', ONE, sq(x))));
        case 'sqrt': return chain(bin('/', ONE, bin('*', TWO, call('sqrt', x))));
        case 'cbrt': return chain(bin('/', ONE, bin('*', num(3), sq(call('cbrt', x)))));
        case 'root': return D(bin('^', y, bin('/', ONE, x)));
        case 'exp': return chain(n);
        case 'ln': return chain(bin('/', ONE, x));
        case 'log': return chain(bin('/', ONE, bin('*', x, call('ln', num(10)))));
        case 'logb': return D(bin('/', call('ln', y), call('ln', x)));
        case 'abs': return chain(call('sign', x));
        case 'erf': return chain(bin('*', bin('/', TWO, call('sqrt', vr('π'))), bin('^', vr('e'), neg(sq(x)))));
        case 'pct': return bin('/', D(x), num(100));
        case 'sign': case 'floor': case 'ceil': return num(0);
      }
      throw new CalcError(`I can't differentiate ${n.f} with symbols`);
    }
    case 'bind': {
      if (n.f === 'int' && n.lo && n.hi) {
        const at = (x: Node) => bin('*', substitute(n.body, { [n.v]: x }), D(x));
        if (!dependsOn(n.body, v) || n.v === v) return bin('-', at(n.hi), at(n.lo));
      }
      if (n.f === 'int' && !n.lo && n.v === v) return n.body;
      if (n.f === 'sum' && !dependsOn(n.lo!, v) && !dependsOn(n.hi!, v)) return { ...n, body: diff(n.body, v, g) };
      if (n.f === 'deriv' && !n.lo) return D(diff(n.body, n.v, g));
    }
    // eslint-disable-next-line no-fallthrough
    default: throw new CalcError("I can't differentiate that with symbols");
  }
}

/** Work out any d/dx(…) and ∫…dx that has no numbers attached, leaving plain algebra. */
export function resolveCalculus(n: Node, angle: Angle): Node {
  const m = mapNode(n, (c) => resolveCalculus(c, angle));
  if (m.t !== 'bind') return m;
  if (m.f === 'deriv') {
    const r = diff(m.body, m.v, angle);
    return m.lo ? simplify(substitute(r, { [m.v]: m.lo })) : r;
  }
  if (m.f === 'int' && !m.lo) {
    const r = antiderivative(m.body, m.v, angle);
    if (!r) throw new CalcError("There's no simple formula for that integral. Give it limits to get a number");
    return r;
  }
  return m;
}

/* ---------- Antiderivatives ---------- */

/** a, b with n = a·v + b, or null. */
function linear(n: Node, v: string): [Node, Node] | null {
  const a = diff(n, v);
  if (dependsOn(a, v)) return null;
  return [a, simplify(substitute(n, { [v]: num(0) }))];
}

export function antiderivative(n: Node, v: string, angle: Angle = 'rad'): Node | null {
  if (angle !== 'rad' && uses(n, (x) => x.t === 'call' && /^a?(sin|cos|tan|sec|csc|cot)$/.test(x.f))) return null;
  try {
    for (const form of [simplify(n), expand(n)]) {
      const r = integrateNode(form, v, 0);
      if (r) return simplify(r);
    }
  } catch { /* fall through: no closed form found */ }
  return null;
}

function split(n: Node, v: string): { k: Node[]; xs: Node[]; under: Node[] } {
  const out = { k: [] as Node[], xs: [] as Node[], under: [] as Node[] };
  const walk = (m: Node, down: boolean) => {
    if (m.t === 'neg') { out.k.push(num(-1, '-1')); walk(m.a, down); }
    else if (m.t === 'bin' && m.op === '*') { walk(m.a, down); walk(m.b, down); }
    else if (m.t === 'bin' && m.op === '/') { walk(m.a, down); walk(m.b, !down); }
    else if (!dependsOn(m, v)) out.k.push(down ? bin('/', ONE, m) : m);
    else (down ? out.under : out.xs).push(m);
  };
  walk(n, false);
  return out;
}
const product = (xs: Node[]) => (xs.length ? xs.reduce((a, b) => bin('*', a, b)) : ONE);

function integrateNode(n: Node, v: string, depth: number): Node | null {
  if (depth > 6) return null;
  const go = (m: Node) => integrateNode(m, v, depth + 1);
  const x = vr(v);
  if (!dependsOn(n, v)) return bin('*', n, x);
  if (n.t === 'neg') { const a = go(n.a); return a && neg(a); }
  if (n.t === 'bin' && (n.op === '+' || n.op === '-')) {
    const a = go(n.a), b = a && go(n.b);
    return a && b ? bin(n.op, a, b) : null;
  }
  const parts = split(n, v), { xs, under } = parts;
  const k = parts.k.filter((m) => { const c = evalExact(m); return !c || !feq(c, F1); });
  if (k.length) { const r = go(simplify(bin('/', product(xs), product(under)))); return r && bin('*', product(k), r); }

  // x·√x, 1/x², x³/√x … are all one power of x.
  const powers = [...xs.map((m) => powerOf(m, v)), ...under.map((m) => { const p = powerOf(m, v); return p && fneg(p); })];
  if (powers.every((p) => p)) {
    const p = fadd((powers as Frac[]).reduce(fadd, F0), F1);
    return isZero(p) ? call('ln', call('abs', x)) : bin('/', bin('^', x, fracNode(p)), fracNode(p));
  }
  if (xs.length === 1 && !under.length) return integrateFactor(xs[0], v);
  if (!xs.length && under.length === 1) return integrateReciprocal(under[0], v);

  // u′·g(u): try each inner piece as the substitution.
  const seen = new Set<string>();
  const inner: Node[] = [];
  const collect = (m: Node) => {
    if (m.t === 'call') inner.push(m.args[m.args.length - 1], m);
    if (m.t === 'bin' && m.op === '^') inner.push(m.a, m.b);
    children(m).forEach(collect);
  };
  [...xs, ...under].forEach((m) => { inner.push(m); collect(m); });
  for (const u of inner) {
    const id = key(u);
    if (seen.has(id) || !dependsOn(u, v) || u.t === 'var') continue;
    seen.add(id);
    const du = diff(u, v);
    if (du.t === 'num' && du.v === 0) continue;
    const mark = vr('µ');
    const rest = simplify(replace(simplify(bin('/', n, du)), id, mark));
    if (dependsOn(rest, v)) continue;
    const r = integrateNode(rest, 'µ', depth + 1);
    if (r) return substitute(r, { µ: u });
  }

  // By parts: polynomial × (e, sin, cos) going down, or ln / arctan × polynomial.
  if (!under.length && xs.length >= 2) {
    const poly = xs.filter((m) => isPoly(m, v)), rest = xs.filter((m) => !isPoly(m, v));
    if (poly.length && rest.length === 1) {
      const p = product(poly), f = rest[0];
      const logLike = f.t === 'call' && ['ln', 'log', 'atan', 'asin', 'acos'].includes(f.f);
      const [u, dv] = logLike ? [f, p] : [p, f];
      const w = integrateNode(simplify(dv), v, depth + 1);
      if (w) {
        const tail = go(expand(bin('*', w, diff(u, v))));
        if (tail) return bin('-', bin('*', u, w), tail);
      }
    }
  }
  return null;
}
function powerOf(m: Node, v: string): Frac | null {
  if (m.t === 'var') return m.n === v ? F1 : null;
  if (m.t === 'call' && m.f === 'sqrt') { const p = powerOf(m.args[0], v); return p && fdiv(p, frac(2)); }
  if (m.t === 'bin' && m.op === '^') { const p = powerOf(m.a, v), e = evalExact(m.b); return p && e && fmul(p, e); }
  return null;
}
const isPoly = (m: Node, v: string): boolean => (m.t === 'var' && m.n === v) || (m.t === 'bin' && m.op === '^' && m.a.t === 'var' && m.a.n === v && m.b.t === 'num' && Number.isInteger(m.b.v) && m.b.v > 0) || (m.t === 'bin' && (m.op === '+' || m.op === '-') && [m.a, m.b].every((q) => !dependsOn(q, v) || isPoly(q, v) || (split(q, v).xs.every((z) => isPoly(z, v)) && !split(q, v).under.length)));
const replace = (n: Node, id: string, by: Node): Node => (key(n) === id ? by : mapNode(n, (c) => replace(c, id, by)));

function integrateFactor(n: Node, v: string): Node | null {
  const x = vr(v);
  if (n.t === 'var') return bin('/', bin('^', x, TWO), TWO);
  if (n.t === 'bin' && n.op === '^') {
    if (!dependsOn(n.b, v)) {
      const l = linear(n.a, v);
      if (l) {
        if (n.b.t === 'neg' && n.b.a.t === 'num' && n.b.a.v === 1) return bin('/', call('ln', call('abs', n.a)), l[0]);
        const up = simplify(bin('+', n.b, ONE));
        return bin('/', bin('^', n.a, up), bin('*', up, l[0]));
      }
      const sq = n.b.t === 'num' && n.b.v === 2 && n.a.t === 'call' ? n.a : null;
      const lin = sq && linear(sq.args[0], v);
      if (sq && lin) {
        const u = sq.args[0], a = lin[0];
        const double = call('sin', bin('*', TWO, u));
        if (sq.f === 'sin') return bin('-', bin('/', x, TWO), bin('/', double, bin('*', num(4), a)));
        if (sq.f === 'cos') return bin('+', bin('/', x, TWO), bin('/', double, bin('*', num(4), a)));
        if (sq.f === 'sec') return bin('/', call('tan', u), a);
        if (sq.f === 'csc') return neg(bin('/', call('cot', u), a));
        if (sq.f === 'tan') return bin('-', bin('/', call('tan', u), a), x);
      }
      return null;
    }
    if (!dependsOn(n.a, v)) {
      const l = linear(n.b, v);
      return l && bin('/', n, bin('*', l[0], call('ln', n.a)));
    }
    return null;
  }
  if (n.t !== 'call') return null;
  const u = n.args[n.args.length - 1];
  const l = linear(u, v);
  if (!l) return null;
  const over = (m: Node) => bin('/', m, l[0]);
  const lnabs = (m: Node) => call('ln', call('abs', m));
  switch (n.f) {
    case 'sin': return over(neg(call('cos', u)));
    case 'cos': return over(call('sin', u));
    case 'tan': return over(neg(lnabs(call('cos', u))));
    case 'cot': return over(lnabs(call('sin', u)));
    case 'sec': return over(lnabs(bin('+', call('sec', u), call('tan', u))));
    case 'csc': return over(neg(lnabs(bin('+', call('csc', u), call('cot', u)))));
    case 'sinh': return over(call('cosh', u));
    case 'cosh': return over(call('sinh', u));
    case 'tanh': return over(call('ln', call('cosh', u)));
    case 'ln': return over(bin('-', bin('*', u, n), u));
    case 'log': return over(bin('/', bin('-', bin('*', u, call('ln', u)), u), call('ln', num(10))));
    case 'sqrt': return over(bin('/', bin('*', TWO, bin('*', u, n)), num(3)));
    case 'cbrt': return over(bin('/', bin('*', num(3), bin('*', u, n)), num(4)));
    case 'atan': return over(bin('-', bin('*', u, n), bin('/', call('ln', bin('+', ONE, bin('^', u, TWO))), TWO)));
    case 'asin': return over(bin('+', bin('*', u, n), call('sqrt', bin('-', ONE, bin('^', u, TWO)))));
    case 'acos': return over(bin('-', bin('*', u, n), call('sqrt', bin('-', ONE, bin('^', u, TWO)))));
    case 'abs': return over(bin('/', bin('*', u, n), TWO));
  }
  return null;
}

function integrateReciprocal(q: Node, v: string): Node | null {
  const l = linear(q, v);
  if (l) return bin('/', call('ln', call('abs', q)), l[0]);
  if (q.t === 'bin' && q.op === '^' && !dependsOn(q.b, v)) {
    const m = linear(q.a, v);
    if (m) { const up = simplify(bin('-', ONE, q.b)); return bin('/', bin('^', q.a, up), bin('*', up, m[0])); }
    if (q.b.t === 'num' && q.b.v === 2 && q.a.t === 'call' && q.a.f === 'cos') { const w = linear(q.a.args[0], v); return w && bin('/', call('tan', q.a.args[0]), w[0]); }
    if (q.b.t === 'num' && q.b.v === 2 && q.a.t === 'call' && q.a.f === 'cosh') { const w = linear(q.a.args[0], v); return w && bin('/', call('tanh', q.a.args[0]), w[0]); }
  }
  // 1/√(…): straight line or a² − x² or x² ± a²
  const root = q.t === 'call' && q.f === 'sqrt' ? q.args[0] : null;
  const c = coefficients(root ?? q, v);
  if (!c || c.length > 3) return null;
  const [C, B, A] = [c[0], c[1] ?? F0, c[2] ?? F0];
  const x = vr(v), N = fracNode;
  if (root) {
    if (c.length === 2) return bin('/', bin('*', TWO, q), N(B));
    if (!isZero(B)) return null;
    if (fcmp(A, F0) < 0 && fcmp(C, F0) > 0) return bin('/', call('asin', bin('*', x, call('sqrt', N(fdiv(fneg(A), C))))), call('sqrt', N(fneg(A))));
    if (fcmp(A, F0) > 0) return bin('/', call('ln', call('abs', bin('+', bin('*', x, call('sqrt', N(A))), q))), call('sqrt', N(A)));
    return null;
  }
  const disc = fadd(fmul(B, B), fneg(fmul(frac(4), fmul(A, C))));
  const u = bin('+', bin('*', bin('*', TWO, N(A)), x), N(B));
  if (fcmp(disc, F0) < 0) {
    const s = call('sqrt', N(fneg(disc)));
    return bin('*', bin('/', TWO, s), call('atan', simplify(bin('/', u, s))));
  }
  if (isZero(disc)) return neg(bin('/', TWO, u));
  const s = call('sqrt', N(disc));
  return bin('/', call('ln', call('abs', bin('/', simplify(bin('-', u, s)), simplify(bin('+', u, s))))), s);
}

/** Exact polynomial coefficients [c0, c1, c2…] in v, or null if it isn't a polynomial. */
export function coefficients(n: Node, v: string): Frac[] | null {
  let s: Sum;
  try { s = toSum(n, true); } catch { return null; }
  const out: Frac[] = [];
  for (const t of s.values()) {
    let p = 0;
    for (const f of t.f.values()) {
      const e = evalExact(f.exp);
      if (f.base.t !== 'var' || f.base.n !== v || !e || !isInt(e) || e.n < BigInt(0) || e.n > BigInt(60)) return null;
      p = Number(e.n);
    }
    out[p] = t.c;
  }
  if (!out.length) out[0] = F0;
  for (let i = 0; i < out.length; i++) out[i] ??= F0;
  return out;
}

/** (x²−4)/(x−2) → x+2: divide out whatever polynomial the top and bottom share. */
export function cancel(n: Node, v: string): Node {
  if (n.t === 'neg') return simplify(neg(cancel(n.a, v)));
  if (n.t !== 'bin' || n.op !== '/') return n;
  const top = coefficients(n.a, v), bottom = coefficients(n.b, v);
  if (!top || !bottom || bottom.length < 2 || top.length < 2) return n;
  const trim = (c: Frac[]) => { while (c.length > 1 && isZero(c[c.length - 1])) c.pop(); return c; };
  const divide = (a: Frac[], b: Frac[]): [Frac[], Frac[]] => {
    const r = [...a], q: Frac[] = [];
    for (let i = a.length - b.length; i >= 0; i--) { q[i] = fdiv(r[i + b.length - 1], b[b.length - 1]); b.forEach((x, j) => { r[i + j] = fadd(r[i + j], fneg(fmul(q[i], x))); }); }
    return [q, trim(r.slice(0, b.length - 1).length ? r.slice(0, b.length - 1) : [F0])];
  };
  let a = trim([...top]), b = trim([...bottom]);
  if (a.length < b.length) [a, b] = [b, a];
  while (!(b.length === 1 && isZero(b[0]))) { if (b.length === 1) return n; [a, b] = [b, divide(a, b)[1]]; }
  if (a.length < 2) return n;
  const back = (c: Frac[]) => c.reduce<Node>((s, k, i) => bin('+', s, bin('*', fracNode(k), i ? bin('^', vr(v), num(i)) : ONE)), num(0));
  return simplify(bin('/', simplify(back(divide(trim([...top]), a)[0])), simplify(back(divide(trim([...bottom]), a)[0]))));
}

/** Like coefficients, but other letters are allowed: ax²+bx+c gives [c, b, a]. */
export function symbolicCoefficients(n: Node, v: string): Node[] | null {
  let s: Sum;
  try { s = toSum(n, true); } catch { return null; }
  const parts: Sum[] = [];
  for (const t of s.values()) {
    let p = 0;
    const f = new Map(t.f);
    for (const [id, x] of t.f) {
      if (x.base.t === 'var' && x.base.n === v) {
        const e = evalExact(x.exp);
        if (!e || !isInt(e) || e.n < BigInt(0) || e.n > BigInt(20)) return null;
        p = Number(e.n);
        f.delete(id);
      } else if (dependsOn(x.base, v) || dependsOn(x.exp, v)) return null;
    }
    addTo((parts[p] ??= new Map()), { c: t.c, f });
  }
  return Array.from(parts, (q) => (q ? fromSum(q) : num(0)));
}
