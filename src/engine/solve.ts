/** Equations, inequalities and systems. */
import { CalcError, Node, bin, call, children, freeVars, inlineFns, neg, num, substitute, vr } from './parse';
import { Env, Real, compile } from './real';
import { Cx, div, mul } from './complex';
import { F0, F1, Frac, fadd, fcmp, fdiv, feq, fmul, fneg, fnum, frac, fracNode, fsub, isZero, rationalize, recognize, squareFree, bgcd } from './exact';
import { coefficients, diff, simplify, symbolicCoefficients } from './symbolic';

export type Root = { node: Node | null; re: number; im: number };
export type Line = { text?: string; math?: Node };
export type Solved = { v: string; roots: Root[]; note?: string; steps: Line[] };

const eq = (a: Node, b: Node): Node => ({ t: 'cmp', ops: ['='], args: [a, b] });
const real = (x: number, node: Node | null = null): Root => ({ node: node ?? recognize(x) ?? (Number.isInteger(x) ? num(x) : null), re: x, im: 0 });
/** Fractions stay exact while they are short enough to read. */
const exact = (f: Frac): Root => ({ node: f.d.toString().length <= 6 ? fracNode(f) : null, re: fnum(f), im: 0 });

const TRIG = /^a?(sin|cos|tan|sec|csc|cot)$/;
/** In sin(x) = x/2 the bare x is a plain number, so sin has to read it as radians. */
function angleFor(n: Node, v: string, env: Env): { env: Env; trig: boolean } {
  let trig = false, bare = false;
  const walk = (m: Node, inside: boolean) => {
    if (m.t === 'var' && m.n === v && !inside) bare = true;
    const t = m.t === 'call' && TRIG.test(m.f);
    if (t && freeVars(m).has(v)) trig = true;
    children(m).forEach((c) => walk(c, inside || t));
  };
  walk(n, false);
  return { env: trig && bare ? { ...env, angle: 'rad' } : env, trig };
}
const ANGLE = { deg: 'degrees', rad: 'radians', grad: 'gradians' };

export function solveEquation(node: Node, v: string, base: Env): Solved {
  const { env, trig } = angleFor(node, v, base);
  if (node.t === 'cmp' && (node.ops.length > 1 || node.ops[0] !== '=')) throw new CalcError('Use a single = sign to solve');
  const [lhs, rhs] = node.t === 'cmp' ? node.args : [node, num(0)];
  const exactly = (env as { exact?: Record<string, Frac> }).exact ?? {};
  const known = Object.fromEntries(Object.entries(env.vars).filter(([k]) => k !== v).map(([k, x]) => [k, exactly[k] ? fracNode(exactly[k]) : num(x)]));
  const f = substitute(inlineFns(bin('-', lhs, rhs), env.fns), known);
  if (!freeVars(f).has(v)) throw new CalcError(`There is no ${v} in this equation`);
  const others = [...freeVars(f)].filter((x) => x !== v);
  if (others.length) return rearrange(f, v);

  const c = coefficients(f, v);
  if (c) return solvePolynomial(c, v);

  const g = compile(f, env);
  const unit = env.angle === 'deg' ? 36 : env.angle === 'grad' ? 40 : 1;
  const { roots, more } = realRoots((x) => g({ [v]: x }), unit);
  if (!roots.length) return { v, roots: [], note: 'No real solution found', steps: [] };
  const notes = [trig && `${v} is in ${ANGLE[env.angle]}.`, more && `Showing solutions from −${10 * unit} to ${10 * unit}; there are more beyond.`].filter(Boolean);
  return {
    v, steps: [], roots: roots.map((x) => real(x)),
    note: notes.join(' ') || undefined,
  };
}

function rearrange(f: Node, v: string): Solved {
  const c = symbolicCoefficients(f, v);
  const steps: Line[] = [];
  const root = (n: Node): Root => ({ node: simplify(n), re: NaN, im: 0 });
  if (c?.length === 2) {
    steps.push({ text: `Collect the ${v} terms`, math: eq(bin('*', c[1], vr(v)), simplify(neg(c[0]))) }, { text: `Divide by what multiplies ${v}` });
    return { v, steps, roots: [root(bin('/', neg(c[0]), c[1]))] };
  }
  if (c?.length === 3) {
    const [C, B, A] = c;
    const disc = simplify(bin('-', bin('^', B, num(2)), bin('*', num(4), bin('*', A, C))));
    steps.push({ text: 'Use the quadratic formula. Under the root:', math: disc });
    const half = (sign: '+' | '-') => ({ node: bin('/', B.t === 'num' && B.v === 0 ? (sign === '+' ? call('sqrt', disc) : neg(call('sqrt', disc))) : bin(sign, simplify(neg(B)), call('sqrt', disc)), simplify(bin('*', num(2), A))), re: NaN, im: 0 });
    return { v, steps, roots: [half('+'), half('-')] };
  }
  throw new CalcError(`With other letters around, ${v} can only be isolated when its highest power is 1 or 2`);
}

export function polyNode(c: Frac[], v: string): Node {
  return simplify(c.reduce<Node>((a, k, i) => bin('+', a, bin('*', fracNode(k), i ? bin('^', vr(v), num(i)) : num(1))), num(0)));
}
const horner = (c: Frac[], x: Frac) => c.reduceRight((a, k) => fadd(fmul(a, x), k), F0);

export function solvePolynomial(raw: Frac[], v: string): Solved {
  let c = [...raw];
  while (c.length > 1 && isZero(c[c.length - 1])) c.pop();
  if (c.length === 1) return isZero(c[0]) ? { v, roots: [], note: `True for every ${v}`, steps: [] } : { v, roots: [], note: 'No solution', steps: [] };

  // Clear fractions so the working uses whole numbers.
  const l = c.reduce((a, k) => (a / bgcd(a, k.d)) * k.d, BigInt(1));
  c = c.map((k) => fmul(k, frac(l)));
  const g = c.reduce((a, k) => bgcd(a, k.n), BigInt(0));
  c = c.map((k) => fdiv(k, frac(g)));
  if (fcmp(c[c.length - 1], F0) < 0) c = c.map(fneg);

  const steps: Line[] = [{ text: 'Bring everything to one side', math: eq(polyNode(c, v), num(0)) }];
  const zero = num(0);
  if (c.length === 2) {
    const x = fdiv(fneg(c[0]), c[1]);
    if (!isZero(c[0])) steps.push({ text: 'Move the number across', math: eq(simplify(bin('*', fracNode(c[1]), vr(v))), fracNode(fneg(c[0]))) });
    if (!feq(c[1], F1)) steps.push({ text: `Divide by ${c[1].n}`, math: eq(vr(v), fracNode(x)) });
    return { v, roots: [exact(x)], steps };
  }

  const degree = c.length - 1;
  const found: Frac[] = [];
  let rest = c;
  if (degree > 2) {
    for (let again = true; again && rest.length > 3; ) {
      again = false;
      for (const r of durandKerner(rest.map(fnum))) {
        if (Math.abs(r.im) > 1e-3 * Math.max(1, Math.abs(r.re))) continue;
        for (const tol of [1e-12, 1e-8, 1e-4]) {
          const q = rationalize(r.re, 2000, tol);
          if (!q || !isZero(horner(rest, frac(q[0], q[1])))) continue;
          const x = frac(q[0], q[1]);
          found.push(x);
          const next: Frac[] = [];
          rest.reduceRight((carry, k, i) => { const y = fadd(fmul(carry, x), k); if (i) next[i - 1] = y; return y; }, F0);
          rest = next;
          again = true;
          break;
        }
        if (again) break;
      }
    }
    if (found.length) {
      const factor = (x: Frac): Node => (isZero(x) ? vr(v) : polyNode([fneg(frac(x.n)), frac(x.d)], v));
      const k = found.reduce((a, x) => fmul(a, frac(x.d)), F1);
      const tail = rest.map((q) => fdiv(q, k));
      const factors = found.map(factor);
      if (tail.length > 1 || !feq(tail[0], F1)) factors.push(polyNode(tail, v));
      steps.push({ text: 'Factor it', math: eq(factors.reduce((a, b) => bin('*', a, b)), zero) });
    }
  }

  let roots = found.map(exact);
  if (rest.length === 2) roots.push(exact(fdiv(fneg(rest[0]), rest[1])));
  else if (rest.length === 3) roots.push(...quadratic(rest, v, steps, degree === 2));
  else if (rest.length > 3) {
    const k = rest.map(fnum);
    roots.push(...durandKerner(k).map((z): Root => {
      if (Math.abs(z.im) < 1e-7 * Math.max(1, Math.abs(z.re))) return real(polish(k, z.re));
      return { node: null, re: Math.abs(z.re) < 1e-12 ? 0 : z.re, im: z.im };
    }));
  }
  const distinct = roots.filter((r, i) => roots.findIndex((q) => Math.abs(q.re - r.re) < 1e-9 * Math.max(1, Math.abs(r.re)) && Math.abs(q.im - r.im) < 1e-9 * Math.max(1, Math.abs(r.im))) === i);
  const repeated = distinct.length < roots.length;
  roots = distinct.sort((a, b) => (a.im === 0 ? 0 : 1) - (b.im === 0 ? 0 : 1) || a.re - b.re || b.im - a.im);
  const allComplex = roots.every((r) => r.im !== 0);
  return { v, roots, steps, note: allComplex ? 'No real solutions. These are the complex ones.' : repeated ? (roots.length === 1 ? 'One repeated solution' : 'One of these solutions repeats') : undefined };
}

function quadratic(c: Frac[], v: string, steps: Line[], explain: boolean): Root[] {
  const [C, B, A] = c;
  const l = [A, B, C].reduce((a, k) => (a / bgcd(a, k.d)) * k.d, BigInt(1));
  const [a, b, k] = [A, B, C].map((x) => fmul(x, frac(l)));
  const disc = fsub(fmul(b, b), fmul(frac(4), fmul(a, k)));
  const D = fnum(disc);
  const two = fmul(frac(2), a);
  if (explain) {
    const sub = (x: Frac) => fracNode(x);
    steps.push({ text: `Discriminant b² − 4ac, with a = ${a.n}, b = ${b.n}, c = ${k.n}`.replace(/-/g, '−'), math: eq(bin('-', bin('^', sub(b), num(2)), bin('*', bin('*', num(4), sub(a)), sub(k))), fracNode(disc)) });
    steps.push({ text: D > 0 ? 'Positive, so there are two real solutions' : D === 0 ? 'Zero, so there is one repeated solution' : 'Negative, so the solutions are complex' });
  }
  const mid = fdiv(fneg(b), two);
  if (D === 0) return [exact(mid), exact(mid)];
  const abs = Math.abs(D);
  const [out, inside] = abs < 1e13 ? squareFree(abs) : [1, abs];
  const side = Math.sqrt(abs) / Math.abs(fnum(two));
  if (D > 0 && inside === 1) {
    const s = fdiv(frac(out), two);
    const lo = fsub(mid, s), hi = fadd(mid, s);
    if (explain) {
      const f = (x: Frac) => (isZero(x) ? vr(v) : polyNode([fneg(frac(x.n)), frac(x.d)], v));
      const lead = fdiv(a, frac(lo.d * hi.d));
      const both = bin('*', f(lo), f(hi));
      steps.push({ text: 'Which factors as', math: eq(feq(lead, F1) ? both : bin('*', fracNode(lead), both), num(0)) });
    }
    return [exact(lo), exact(hi)];
  }
  // (−b ± out√inside) / 2a, reduced
  const bn = -b.n, g = bgcd(bgcd(bn, BigInt(out)), two.n);
  const den = Number(two.n / g), p = Number(bn / g), q = out / Number(g);
  const surd = inside === 1 ? (q === 1 ? null : num(q)) : q === 1 ? call('sqrt', num(inside)) : bin('*', num(q), call('sqrt', num(inside)));
  const make = (sg: 1 | -1): Node => {
    const part = D > 0 ? surd! : surd ? bin('*', surd, vr('i')) : vr('i');
    const top = p === 0 ? (sg > 0 ? part : neg(part)) : bin(sg > 0 ? '+' : '-', num(p), part);
    return den === 1 ? top : top.t === 'neg' ? neg(bin('/', top.a, num(den))) : bin('/', top, num(den));
  };
  if (explain) steps.push({ text: 'Quadratic formula', math: eq(vr(v), bin('/', { t: 'call', f: '±', args: [fracNode(fneg(b)), call('sqrt', fracNode(disc))] }, fracNode(two))) });
  const m = fnum(mid);
  return D > 0 ? [{ node: make(-1), re: m - side, im: 0 }, { node: make(1), re: m + side, im: 0 }] : [{ node: make(1), re: m, im: side }, { node: make(-1), re: m, im: -side }];
}

/** All complex roots at once. */
export function durandKerner(c: number[]): Cx[] {
  const n = c.length - 1;
  const a = c.map((x) => x / c[n]);
  const radius = 1 + Math.max(...a.slice(0, n).map(Math.abs));
  const r0 = Math.min(radius, Math.pow(Math.abs(a[0]) || 1, 1 / n) + 0.5);
  let z: Cx[] = Array.from({ length: n }, (_, i) => ({ re: r0 * Math.cos((2 * Math.PI * i) / n + 0.4), im: r0 * Math.sin((2 * Math.PI * i) / n + 0.4) }));
  for (let it = 0; it < 800; it++) {
    let move = 0;
    z = z.map((x, i) => {
      let p: Cx = { re: 1, im: 0 };
      for (let k = n - 1; k >= 0; k--) { p = mul(p, x); p = { re: p.re + a[k], im: p.im }; }
      let q: Cx = { re: 1, im: 0 };
      z.forEach((y, j) => { if (j !== i) q = mul(q, { re: x.re - y.re, im: x.im - y.im }); });
      const d = div(p, q);
      if (!isFinite(d.re) || !isFinite(d.im)) return { re: x.re + 1e-6 * (i + 1), im: x.im + 1e-6 };
      move = Math.max(move, Math.hypot(d.re, d.im));
      return { re: x.re - d.re, im: x.im - d.im };
    });
    if (move < 1e-15 * radius) break;
  }
  return z;
}
function polish(c: number[], x: number): number {
  for (let i = 0; i < 20; i++) {
    let f = 0, d = 0;
    for (let k = c.length - 1; k >= 0; k--) { d = d * x + f; f = f * x + c[k]; }
    if (!d || !f) break;
    const s = f / d;
    x -= s;
    if (Math.abs(s) < 1e-16 * Math.max(1, Math.abs(x))) break;
  }
  return Math.abs(x) < 1e-14 ? 0 : x;
}

/** Root of f between a and b, given a sign change. */
export function bisect(f: (x: number) => number, a: number, b: number, fa = f(a)): number {
  for (let i = 0; i < 200; i++) {
    const m = (a + b) / 2;
    if (m === a || m === b) break;
    const fm = f(m);
    if (fm === 0) return m;
    if (Number.isNaN(fm)) return NaN;
    if (fa < 0 === fm < 0) { a = m; fa = fm; } else b = m;
  }
  return Math.abs(f(a)) < Math.abs(f(b)) ? a : b;
}
export function minimize(f: (x: number) => number, a: number, b: number): number {
  const k = (Math.sqrt(5) - 1) / 2;
  let c = b - k * (b - a), d = a + k * (b - a), fc = f(c), fd = f(d);
  for (let i = 0; i < 90 && b - a > 1e-14 * Math.max(1, Math.abs(a)); i++) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - k * (b - a); fc = f(c); }
    else { a = c; c = d; fc = fd; d = a + k * (b - a); fd = f(d); }
  }
  return (a + b) / 2;
}
const tidy = (x: number) => { const r = Number(x.toPrecision(11)); return Math.abs(r - x) < 1e-10 * Math.max(1e-3, Math.abs(x)) && String(r).length < 9 ? r : x; };

export function rootsBetween(f: (x: number) => number, xs: number[]): number[] {
  const out: number[] = [];
  const push = (x: number) => { x = tidy(Math.abs(x) < 1e-10 ? 0 : x); if (!out.some((y) => Math.abs(x - y) < 1e-7 * Math.max(1, Math.abs(x)))) out.push(x); };
  const ys = xs.map(f);
  for (let i = 0; i < xs.length; i++) {
    if (ys[i] === 0) { push(xs[i]); continue; }
    if (!i || !isFinite(ys[i]) || !isFinite(ys[i - 1]) || ys[i - 1] === 0) continue;
    if (ys[i] < 0 !== ys[i - 1] < 0) {
      const r = bisect(f, xs[i - 1], xs[i], ys[i - 1]);
      // A pole flips sign too, but there f blows up instead of vanishing.
      if (Math.abs(f(r)) <= Math.min(Math.abs(ys[i]), Math.abs(ys[i - 1])) + 1e-12) push(r);
    } else if (i > 1 && isFinite(ys[i - 2]) && Math.abs(ys[i - 1]) <= Math.abs(ys[i]) && Math.abs(ys[i - 1]) <= Math.abs(ys[i - 2])) {
      const r = minimize((x) => Math.abs(f(x)), xs[i - 2], xs[i]);
      if (Math.abs(f(r)) < 1e-12 * Math.max(1, Math.abs(ys[i]), Math.abs(ys[i - 2]))) push(r);
    }
  }
  return out.sort((a, b) => a - b);
}

function realRoots(f: (x: number) => number, unit: number): { roots: number[]; more: boolean } {
  const near: number[] = [];
  for (let i = -2000; i <= 2000; i++) near.push((i / 200) * unit);
  const far: number[] = [];
  for (let i = 0; i <= 4000; i++) far.push(10 * unit * 10 ** (i / 800));
  const roots = rootsBetween(f, near);
  if (roots.length >= 5) return { roots, more: rootsBetween(f, far.slice(0, 800)).length > 0 };
  const all = [...rootsBetween(f, far.map((x) => -x).reverse()), ...roots, ...rootsBetween(f, far)].sort((a, b) => a - b);
  const uniq = all.filter((x, i) => !i || Math.abs(x - all[i - 1]) > 1e-7 * Math.max(1, Math.abs(x)));
  return uniq.length > 12 ? { roots: roots.length ? roots : uniq.slice(0, 12), more: true } : { roots: uniq, more: false };
}

/* ---------- Inequalities ---------- */

export type Interval = { lo: number; hi: number; loIn: boolean; hiIn: boolean };

export function solveInequality(node: Node, v: string, base: Env): Interval[] {
  const { env } = angleFor(node, v, base);
  if (node.t !== 'cmp') throw new CalcError('Type an inequality, like x² > 4');
  const f = inlineFns(node, env.fns);
  if ([...freeVars(f)].some((x) => x !== v && !(x in env.vars))) throw new CalcError(`Only ${v} can be unknown in an inequality`);
  const test = compile(f, env);
  const holds = (x: number) => test({ [v]: x }) === 1;
  const edges: Node[] = [];
  if (f.t === 'cmp') for (let i = 0; i < f.ops.length; i++) edges.push(bin('-', f.args[i], f.args[i + 1]));
  const walk = (n: Node) => {
    if (n.t === 'bin' && n.op === '/') edges.push(n.b);
    if (n.t === 'call' && ['sqrt', 'ln', 'log'].includes(n.f)) edges.push(n.args[0]);
    if (n.t === 'bin' && n.op === '^') edges.push(n.a);
    children(n).forEach(walk);
  };
  walk(f);
  const cuts: number[] = [];
  for (const e of edges) {
    if (!freeVars(e).has(v)) continue;
    try { solveEquation(e, v, { ...env, fns: {} }).roots.forEach((r) => { if (r.im === 0) cuts.push(r.re); }); } catch { /* no boundary here */ }
  }
  const pts = [...new Set(cuts)].sort((a, b) => a - b).filter((x, i, xs) => !i || x - xs[i - 1] > 1e-9);
  const out: Interval[] = [];
  const spans = [-Infinity, ...pts, Infinity];
  for (let i = 0; i < spans.length; i++) {
    if (i && i < spans.length - 1 && holds(spans[i])) {
      const last = out[out.length - 1];
      if (last && last.hi === spans[i]) last.hiIn = true;
      else out.push({ lo: spans[i], hi: spans[i], loIn: true, hiIn: true });
    }
    if (i === spans.length - 1) break;
    const [lo, hi] = [spans[i], spans[i + 1]];
    const mid = lo === -Infinity ? (hi === Infinity ? 0 : hi - 1) : hi === Infinity ? lo + 1 : (lo + hi) / 2;
    if (!holds(mid)) continue;
    const last = out[out.length - 1];
    if (last && last.hi === lo && last.hiIn) { last.hi = hi; last.hiIn = false; }
    else out.push({ lo, hi, loIn: false, hiIn: false });
  }
  return out;
}

/* ---------- Systems ---------- */

export type SystemResult = { vars: string[]; solutions: Root[][]; note?: string };

export function solveSystem(eqs: Node[], env: Env): SystemResult {
  const fs = eqs.map((n) => {
    if (n.t !== 'cmp' || n.ops.length !== 1 || n.ops[0] !== '=') throw new CalcError('Each line needs one = sign');
    return inlineFns(bin('-', n.args[0], n.args[1]), env.fns);
  });
  const vars = [...fs.reduce((s, f) => freeVars(f, s), new Set<string>())].sort();
  if (!vars.length) throw new CalcError('There are no letters to solve for');
  const zeroes = Object.fromEntries(vars.map((x) => [x, num(0)]));
  const rows: Frac[][] = [];
  for (const f of fs) {
    const row = vars.map((x) => { let c: Frac[] | null = null; try { c = coefficients(diff(f, x), x); } catch { /* not linear */ } return c && c.length === 1 ? c[0] : null; });
    const k = coefficients(substitute(f, zeroes), vars[0]);
    if (row.some((c) => !c) || !k || k.length > 1) { rows.length = 0; break; }
    rows.push([...(row as Frac[]), fneg(k[0])]);
  }
  if (rows.length) return linearSystem(rows, vars);
  if (fs.length !== vars.length) throw new CalcError(`${vars.length} unknowns (${vars.join(', ')}) need ${vars.length} equations`);
  return newtonSystem(fs, vars, env);
}

function linearSystem(m: Frac[][], vars: string[]): SystemResult {
  const { rows, pivots } = rrefExact(m, vars.length);
  if (rows.some((r) => r.slice(0, -1).every(isZero) && !isZero(r[vars.length]))) return { vars, solutions: [], note: 'No solution. These equations contradict each other' };
  if (pivots.length === vars.length) return { vars, solutions: [vars.map((_, i) => exact(rows[i][vars.length]))] };
  const sol = vars.map((name, i): Root => {
    const r = pivots.indexOf(i);
    if (r < 0) return { node: vr(name), re: NaN, im: 0 };
    const n = vars.reduce<Node>((a, w, j) => (j === i || isZero(rows[r][j]) ? a : bin('-', a, bin('*', fracNode(rows[r][j]), vr(w)))), fracNode(rows[r][vars.length]));
    return { node: simplify(n), re: NaN, im: 0 };
  });
  const free = vars.filter((_, i) => !pivots.includes(i));
  return { vars, solutions: [sol], note: `Infinitely many solutions. Pick any ${free.join(' and ')}` };
}

export function rrefExact(m: Frac[][], cols = m[0].length): { rows: Frac[][]; pivots: number[] } {
  const a = m.map((r) => [...r]);
  const pivots: number[] = [];
  let r = 0;
  for (let c = 0; c < cols && r < a.length; c++) {
    const p = a.findIndex((row, i) => i >= r && !isZero(row[c]));
    if (p < 0) continue;
    [a[r], a[p]] = [a[p], a[r]];
    const k = a[r][c];
    a[r] = a[r].map((x) => fdiv(x, k));
    for (let i = 0; i < a.length; i++) if (i !== r && !isZero(a[i][c])) { const q = a[i][c]; a[i] = a[i].map((x, j) => fsub(x, fmul(q, a[r][j]))); }
    pivots.push(c);
    r++;
  }
  return { rows: a, pivots };
}

function newtonSystem(fs: Node[], vars: string[], env: Env): SystemResult {
  const g: Real[] = fs.map((f) => compile(f, env));
  const n = vars.length;
  const at = (x: number[]) => { const s = Object.fromEntries(vars.map((v, i) => [v, x[i]])); return g.map((f) => f(s)); };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
  const found: number[][] = [];
  for (let start = 0; start < 500; start++) {
    const size = [2, 5, 15, 60][start % 4];
    let x = vars.map(() => rnd() * size);
    for (let it = 0; it < 60; it++) {
      const y = at(x);
      if (y.some((q) => !isFinite(q))) { x = []; break; }
      const J = y.map(() => new Array<number>(n + 1));
      for (let j = 0; j < n; j++) {
        const h = 1e-6 * Math.max(1, Math.abs(x[j]));
        const up = at(x.map((q, k) => (k === j ? q + h : q))), dn = at(x.map((q, k) => (k === j ? q - h : q)));
        for (let i = 0; i < n; i++) J[i][j] = (up[i] - dn[i]) / (2 * h);
      }
      y.forEach((q, i) => (J[i][n] = -q));
      const step = gauss(J);
      if (!step) { x = []; break; }
      x = x.map((q, i) => q + step[i]);
      if (Math.max(...step.map(Math.abs)) < 1e-14 * Math.max(1, ...x.map(Math.abs))) break;
    }
    if (!x.length || x.some((q) => !isFinite(q) || Math.abs(q) > 1e7)) continue;
    if (Math.max(...at(x).map(Math.abs)) > 1e-9 * Math.max(1, ...x.map((q) => q * q))) continue;
    x = x.map((q) => tidy(Math.abs(q) < 1e-9 ? 0 : q));
    if (!found.some((y) => y.every((q, i) => Math.abs(q - x[i]) < 1e-6 * Math.max(1, Math.abs(q))))) found.push(x);
  }
  if (!found.length) return { vars, solutions: [], note: 'No real solution found' };
  found.sort((a, b) => a[0] - b[0] || (a[1] ?? 0) - (b[1] ?? 0));
  return { vars, solutions: found.slice(0, 12).map((s) => s.map((x) => real(x))), note: found.length > 12 ? 'Showing the first 12 solutions' : undefined };
}
export function gauss(m: number[][]): number[] | null {
  const n = m.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(m[i][c]) > Math.abs(m[p][c])) p = i;
    if (!(Math.abs(m[p][c]) > 1e-13)) return null;
    [m[c], m[p]] = [m[p], m[c]];
    for (let i = 0; i < n; i++) if (i !== c) { const k = m[i][c] / m[c][c]; for (let j = c; j <= n; j++) m[i][j] -= k * m[c][j]; }
  }
  return m.map((r, i) => r[n] / r[i]);
}
