/** Turns graph expressions into screen paths. */
import { CalcError, FnDef, Node, bin, call, freeVars, inlineFns, neg, num, parse, substitute, vr } from './parse';
import { Env, Real, compile } from './real';
import { readDefinition } from './calc';
import { bisect, minimize } from './solve';

export type View = { cx: number; cy: number; scale: number }; // centre in graph units, pixels per unit
export type Size = { w: number; h: number };
export type Plot =
  | { kind: 'y'; f: Real; op: string }      // y = f(x), or y < f(x)
  | { kind: 'x'; f: Real; op: string }      // x = f(y)
  | { kind: 'polar'; f: Real }
  | { kind: 'param'; x: Real; y: Real; lo: number; hi: number }
  | { kind: 'point'; x: number; y: number }
  | { kind: 'implicit'; f: Real; op: string }
  | { kind: 'value'; v: number }
  | { kind: 'slider'; name: string; v: number }
  | { kind: 'none' };
export type Item = { plot: Plot; error?: string; missing?: string[] };

const AXES = new Set(['x', 'y', 'r', 'θ', 't']);
const flip: Record<string, string> = { '<': '>', '>': '<', '≤': '≥', '≥': '≤', '=': '=' };

/** Read every line together, since lines can define values and functions for each other. */
export function readItems(texts: string[], sliders: Record<string, number>): { items: Item[]; missing: string[]; used: string[] } {
  const names = new Set<string>();
  for (const t of texts) { const m = /^([a-zA-Z])\(([a-zA-Z](?:,[a-zA-Z])*)\)=/.exec(t); if (m && !'xyei'.includes(m[1])) names.add(m[1]); }
  const fns: Record<string, FnDef> = {};
  const vars: Record<string, number> = { ...sliders };
  const parsed = texts.map((t): { node?: Node; def?: string; error?: string } => {
    if (!t) return {};
    try {
      const d = readDefinition(t, names);
      if (d) { fns[d.name] = d.def; return { def: d.name, node: d.def.body }; }
      return { node: parse(t, { fns: names }) };
    } catch (e) { return { error: message(e) }; }
  });
  const env: Env = { angle: 'rad', vars, fns };
  // a = 3 style lines, in any order.
  const assigns = parsed.map((p) => (p.node?.t === 'cmp' && !p.def && p.node.ops.length === 1 && p.node.ops[0] === '=' && p.node.args[0].t === 'var' && !AXES.has(p.node.args[0].n) && p.node.args[0].n !== 'e' ? { name: p.node.args[0].n, rhs: p.node.args[1] } : null));
  for (let round = 0; round < assigns.length + 1; round++) {
    for (const a of assigns) {
      if (!a) continue;
      try { const v = compile(a.rhs, env)({}); if (!Number.isNaN(v)) vars[a.name] = v; } catch { /* waits for another line */ }
    }
  }
  const allMissing = new Set<string>(), seen = new Set<string>();
  parsed.forEach((p) => p.node && freeVars(p.node, seen));
  const items = parsed.map((p, i): Item => {
    if (p.error) return { plot: { kind: 'none' }, error: p.error };
    if (!p.node) return { plot: { kind: 'none' } };
    const a = assigns[i];
    try {
      if (a) {
        if (!(a.name in vars)) { const miss = missingIn(inlineFns(a.rhs, fns), vars); miss.forEach((m) => allMissing.add(m)); return { plot: { kind: 'none' }, missing: miss }; }
        return { plot: { kind: 'slider', name: a.name, v: vars[a.name] } };
      }
      let node = inlineFns(p.node, fns);
      if (p.def) {
        const { params } = fns[p.def];
        if (params.length > 1) return { plot: { kind: 'none' } };
        node = substitute(node, { [params[0]]: vr('x') });
      }
      const miss = missingIn(node, vars);
      if (miss.length) { miss.forEach((m) => allMissing.add(m)); return { plot: { kind: 'none' }, missing: miss }; }
      return { plot: classify(node, env) };
    } catch (e) { return { plot: { kind: 'none' }, error: message(e) }; }
  });
  return { items, missing: [...allMissing], used: Object.keys(sliders).filter((k) => seen.has(k)) };
}
const message = (e: unknown) => (e instanceof CalcError ? e.message : "I can't graph that");
const missingIn = (n: Node, vars: Record<string, number>) => [...freeVars(n)].filter((v) => !AXES.has(v) && !(v in vars));

function classify(input: Node, env: Env): Plot {
  let node = input, conds: Node[] = [];
  if (node.t === 'cond') { conds = node.conds; node = node.body; }
  const guard = (n: Node): Node => (conds.length ? { t: 'cond', body: n, conds } : n);
  const unknowns = (n: Node) => new Set([...freeVars(n)].filter((v) => !(v in env.vars)));
  const free = unknowns(node);

  if (node.t === 'tuple') {
    if (node.items.length !== 2) throw new CalcError('A point needs two numbers, like (1, 2)');
    const [x, y] = node.items;
    if (!free.size) return { kind: 'point', x: compile(x, env)({}), y: compile(y, env)({}) };
    if ([...free].every((v) => v === 't')) {
      // t runs over a full turn unless { } says otherwise
      let lo = 0, hi = 2 * Math.PI;
      for (const c of conds) if (c.t === 'cmp') {
        const k = c.args.findIndex((a) => a.t === 'var' && a.n === 't');
        if (k > 0) { const v = compile(c.args[k - 1], env)({}); if ('<≤'.includes(c.ops[k - 1])) lo = v; else hi = v; }
        if (k >= 0 && k < c.args.length - 1) { const v = compile(c.args[k + 1], env)({}); if ('<≤'.includes(c.ops[k])) hi = v; else lo = v; }
      }
      return { kind: 'param', x: compile(x, env), y: compile(y, env), lo, hi };
    }
    throw new CalcError('Use t for moving points, like (cos t, sin t)');
  }

  if (node.t !== 'cmp') {
    if (!free.size) return { kind: 'value', v: compile(node, env)({}) };
    if (onlyUses(free, 'x')) return { kind: 'y', f: compile(guard(node), env), op: '=' };
    if (onlyUses(free, 'θ')) return { kind: 'polar', f: compile(guard(node), env) };
    if (onlyUses(free, 'y')) return { kind: 'x', f: compile(guard(node), env), op: '=' };
    throw new CalcError('Add an = sign, like y = 2x');
  }

  if (node.ops.length > 1) {
    // a < y < b: true/false field, drawn as a filled region
    const test = compile(guard(node), env);
    return { kind: 'implicit', f: (s) => (test(s) === 1 ? -1 : 1), op: '≤' };
  }
  const [lhs, rhs] = node.args, op = node.ops[0];
  const alone = (n: Node, v: string) => n.t === 'var' && n.n === v;
  for (const [a, b, o] of [[lhs, rhs, op], [rhs, lhs, flip[op]]] as [Node, Node, string][]) {
    const fb = unknowns(b);
    if (alone(a, 'y') && onlyUses(fb, 'x')) return { kind: 'y', f: compile(guard(b), env), op: o };
    if (alone(a, 'x') && onlyUses(fb, 'y') ) return { kind: 'x', f: compile(guard(b), env), op: o };
    if (alone(a, 'r') && onlyUses(fb, 'θ') && o === '=') return { kind: 'polar', f: compile(guard(b), env) };
  }
  let diff: Node = bin('-', lhs, rhs);
  if (free.has('θ')) throw new CalcError('Write polar curves as r = …, like r = 2 sin θ');
  if (free.has('r')) diff = substitute(diff, { r: call('sqrt', bin('+', bin('^', vr('x'), num(2)), bin('^', vr('y'), num(2)))) });
  if (free.has('t')) throw new CalcError('Use t inside a point, like (cos t, sin t)');
  if (op === '=' ) return { kind: 'implicit', f: compile(guard(diff), env), op };
  const less = op === '<' || op === '≤';
  return { kind: 'implicit', f: compile(guard(less ? diff : neg(diff)), env), op: op === '<' || op === '>' ? '<' : '≤' };
}
const onlyUses = (free: Set<string>, v: string) => [...free].every((x) => x === v);

/* ---------- Screen mapping ---------- */

export const toX = (x: number, v: View, s: Size) => s.w / 2 + (x - v.cx) * v.scale;
export const toY = (y: number, v: View, s: Size) => s.h / 2 - (y - v.cy) * v.scale;
export const fromX = (px: number, v: View, s: Size) => v.cx + (px - s.w / 2) / v.scale;
export const fromY = (py: number, v: View, s: Size) => v.cy - (py - s.h / 2) / v.scale;

/** Gridline spacing: 1, 2 or 5 times a power of ten, about 70px apart. */
export function gridStep(scale: number): { major: number; minor: number } {
  const raw = 70 / scale, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  const major = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  return { major, minor: major / (m >= 1.5 && m < 3.5 ? 4 : 5) };
}

export type Drawn = { line: string; fill?: string; dashed?: boolean };
const r1 = (x: number) => Math.round(x * 10) / 10;

export function draw(plot: Plot, v: View, s: Size, coarse = false): Drawn | null {
  switch (plot.kind) {
    case 'y': case 'x': return drawFunction(plot, v, s, coarse);
    case 'polar': return { line: drawParam((t) => { const r = plot.f({ θ: t }); return [r * Math.cos(t), r * Math.sin(t)]; }, 0, 12 * Math.PI, v, s, coarse ? 900 : 2400) };
    case 'param': return { line: drawParam((t) => [plot.x({ t }), plot.y({ t })], plot.lo, plot.hi, v, s, coarse ? 300 : 900) };
    case 'implicit': return drawImplicit(plot, v, s, coarse ? 12 : 5);
    default: return null;
  }
}

function drawFunction(plot: Extract<Plot, { kind: 'y' | 'x' }>, v: View, s: Size, coarse: boolean): Drawn {
  const swap = plot.kind === 'x';
  const scope: Record<string, number> = {};
  const name = swap ? 'y' : 'x';
  const f = (p: number) => { scope[name] = swap ? fromY(p, v, s) : fromX(p, v, s); return plot.f(scope); };
  const out = (val: number) => (swap ? toX(val, v, s) : toY(val, v, s));
  const along = swap ? s.h : s.w, across = swap ? s.w : s.h;
  const cap = (q: number) => Math.max(-across, Math.min(2 * across, q));
  const step = coarse ? 3 : 1;
  const runs: [number, number][][] = [];
  let run: [number, number][] = [];
  const end = () => { if (run.length > 1) runs.push(run); run = []; };
  let pp = NaN, pq = NaN;
  for (let p = -step; p <= along + step; p += step) {
    const val = f(p);
    const q = isFinite(val) ? out(val) : NaN;
    if (Number.isNaN(q) !== Number.isNaN(pq) && p > -step) {
      // Find where the curve starts or stops, so √x really touches 0.
      let good = Number.isNaN(q) ? pp : p, bad = Number.isNaN(q) ? p : pp;
      for (let i = 0; i < 24; i++) { const m = (good + bad) / 2; if (isFinite(f(m))) good = m; else bad = m; }
      const edge = cap(out(f(good)));
      if (Number.isNaN(q)) { run.push([good, edge]); end(); } else run.push([good, edge]);
    }
    if (!Number.isNaN(q)) {
      if (!Number.isNaN(pq) && Math.abs(q - pq) > 4 && jumps(f, out, pp, p, pq, q)) end();
      run.push([p, cap(q)]);
    }
    pp = p; pq = q;
  }
  end();
  const pt = ([p, q]: [number, number]) => (swap ? `${r1(q)} ${r1(p)}` : `${r1(p)} ${r1(q)}`);
  const line = runs.map((r) => 'M' + r.map(pt).join('L')).join('');
  if (plot.op === '=') return { line };
  const up = plot.op === '>' || plot.op === '≥';
  const edge = swap ? (up ? 2 * across : -across) : up ? -across : 2 * across;
  const fill = runs.map((r) => `M${pt([r[0][0], edge])}L${r.map(pt).join('L')}L${pt([r[r.length - 1][0], edge])}Z`).join('');
  return { line, fill, dashed: plot.op === '<' || plot.op === '>' };
}

/** Is the leap between two neighbours a break (tan x, 1/x, floor x) or just a steep climb? */
function jumps(f: (p: number) => number, out: (v: number) => number, a: number, b: number, qa: number, qb: number): boolean {
  for (let i = 0; i < 12; i++) {
    const m = (a + b) / 2, qm = out(f(m));
    if (!isFinite(qm)) return true;
    if (Math.abs(qm - qa) > Math.abs(qb - qm)) { b = m; qb = qm; } else { a = m; qa = qm; }
    if (Math.abs(qb - qa) < 2) return false;
  }
  return true;
}

function drawParam(at: (t: number) => [number, number], lo: number, hi: number, v: View, s: Size, n: number): string {
  let d = '', open = false, lx = NaN, ly = NaN;
  const far = 4 * Math.max(s.w, s.h);
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(lo + ((hi - lo) * i) / n);
    const px = toX(x, v, s), py = toY(y, v, s);
    if (!isFinite(px) || !isFinite(py) || Math.abs(px) > far || Math.abs(py) > far) { open = false; continue; }
    if (open && Math.hypot(px - lx, py - ly) < 0.4 && i < n) continue;
    d += `${open ? 'L' : 'M'}${r1(px)} ${r1(py)}`;
    open = true; lx = px; ly = py;
  }
  return d;
}

/** Marching squares over f(x, y) = 0, with an optional fill where f < 0. */
function drawImplicit(plot: Extract<Plot, { kind: 'implicit' }>, v: View, s: Size, cell: number): Drawn {
  const nx = Math.ceil(s.w / cell), ny = Math.ceil(s.h / cell);
  const scope: Record<string, number> = {};
  const at = (px: number, py: number) => { scope.x = fromX(px, v, s); scope.y = fromY(py, v, s); return plot.f(scope); };
  const grid: Float64Array[] = [];
  for (let j = 0; j <= ny; j++) { const row = new Float64Array(nx + 1); for (let i = 0; i <= nx; i++) row[i] = at(i * cell, j * cell); grid.push(row); }
  // Secant plus bisection along a cell edge keeps circles round.
  const cross = (ax: number, ay: number, bx: number, by: number, fa: number, fb: number): [number, number] | null => {
    let lo = 0, hi = 1, flo = fa, fhi = fb, t = 0.5;
    for (let i = 0; i < 7; i++) {
      t = i % 2 ? (lo + hi) / 2 : lo + ((hi - lo) * flo) / (flo - fhi);
      if (!(t > lo && t < hi)) t = (lo + hi) / 2;
      const y = at(ax + (bx - ax) * t, ay + (by - ay) * t);
      if (Number.isNaN(y)) return null;
      if (y < 0 === flo < 0) { lo = t; flo = y; } else { hi = t; fhi = y; }
    }
    if (Math.min(Math.abs(flo), Math.abs(fhi)) > Math.max(Math.abs(fa), Math.abs(fb)) * 1.01) return null; // a pole, not a root
    return [ax + (bx - ax) * t, ay + (by - ay) * t];
  };
  let line = '', fill = '';
  const filled = plot.op !== '=';
  /** One square with corner values a b c d (clockwise from top left). */
  const square = (x0: number, y0: number, w: number, a: number, b: number, c: number, d: number) => {
    if (Number.isNaN(a + b + c + d)) return;
    const x1 = x0 + w, y1 = y0 + w;
    if (a < 0 === b < 0 && b < 0 === c < 0 && c < 0 === d < 0) { if (filled && a < 0) fill += `M${r1(x0)} ${r1(y0)}H${r1(x1)}V${r1(y1)}H${r1(x0)}Z`; return; }
    const corners: [number, number, number][] = [[x0, y0, a], [x1, y0, b], [x1, y1, c], [x0, y1, d]];
    const hits: [number, number][] = [], poly: [number, number][] = [];
    for (let k = 0; k < 4; k++) {
      const [px, py, f0] = corners[k], [qx, qy, f1] = corners[(k + 1) % 4];
      if (f0 < 0) poly.push([px, py]);
      if (f0 < 0 !== f1 < 0) { const h = cross(px, py, qx, qy, f0, f1); if (!h) return; hits.push(h); poly.push(h); }
    }
    // Two strands in one square: the middle says which ends belong together.
    // Joined to the first corner → pair top-right and bottom-left; cut off from it → top-left and right-bottom.
    if (hits.length === 4 && at(x0 + w / 2, y0 + w / 2) < 0 !== a < 0) hits.unshift(hits.pop()!);
    for (let k = 0; k + 1 < hits.length; k += 2) line += `M${r1(hits[k][0])} ${r1(hits[k][1])}L${r1(hits[k + 1][0])} ${r1(hits[k + 1][1])}`;
    if (filled && poly.length > 2) fill += 'M' + poly.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L') + 'Z';
  };
  for (let j = 0; j < ny; j++) {
    let from = -1;
    for (let i = 0; i <= nx; i++) {
      if (i === nx) { if (from >= 0) fill += `M${from * cell} ${j * cell}H${i * cell}V${(j + 1) * cell}H${from * cell}Z`; break; }
      const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
      if (filled && a < 0 && b < 0 && c < 0 && d < 0) { if (from < 0) from = i; continue; }
      if (from >= 0) { fill += `M${from * cell} ${j * cell}H${i * cell}V${(j + 1) * cell}H${from * cell}Z`; from = -1; }
      if (a > 0 && b > 0 && c > 0 && d > 0) continue;
      // The curve passes through here, so look again at half the size.
      const x = i * cell, y = j * cell, h = cell / 2;
      const top = at(x + h, y), right = at(x + cell, y + h), bottom = at(x + h, y + cell), left = at(x, y + h), mid = at(x + h, y + h);
      square(x, y, h, a, top, mid, left); square(x + h, y, h, top, b, right, mid); square(x + h, y + h, h, mid, right, c, bottom); square(x, y + h, h, left, mid, bottom, d);
    }
  }
  return { line, fill: filled ? fill : undefined, dashed: plot.op === '<' };
}

/* ---------- Points worth marking ---------- */

export type Mark = { x: number; y: number; kind: 'zero' | 'start' | 'peak' | 'valley' | 'cross' };

export function marks(main: Plot, others: Plot[], v: View, s: Size): Mark[] {
  if (main.kind !== 'y') return [];
  const f = (x: number) => main.f({ x });
  const lo = fromX(0, v, s), hi = fromX(s.w, v, s);
  const n = 400, xs = Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
  const span = (hi - lo) / n;
  const out: Mark[] = [];
  const snap = (x: number) => { const r = Number(x.toPrecision(10)); return Math.abs(x) < span * 1e-6 ? 0 : r; };
  const add = (x: number, y: number, kind: Mark['kind']) => {
    if (!isFinite(x) || !isFinite(y) || out.length > 60) return;
    x = snap(x); y = Math.abs(y) < 1e-9 / v.scale * 100 ? 0 : Number(y.toPrecision(10));
    if (!out.some((m) => Math.abs(m.x - x) < span / 4 && Math.abs(m.y - y) < 4 / v.scale)) out.push({ x, y, kind });
  };
  const zeros = (g: (x: number) => number, hit: (x: number) => void) => {
    let py = g(xs[0]);
    for (let i = 1; i <= n; i++) {
      const y = g(xs[i]);
      if (y === 0) hit(xs[i]);
      else if (isFinite(py) && isFinite(y) && py !== 0 && py < 0 !== y < 0) {
        const r = bisect(g, xs[i - 1], xs[i], py);
        if (Math.abs(g(r)) <= Math.min(Math.abs(py), Math.abs(y)) + 1e-12) hit(r);
      }
      py = y;
    }
  };
  const constant = xs.every((x) => f(x) === f(xs[0]));
  if (!constant) zeros(f, (x) => add(x, 0, 'zero'));
  if (lo < 0 && hi > 0 && isFinite(f(0))) add(0, f(0), 'start');
  const ys = xs.map(f);
  for (let i = 1; i < n && !constant; i++) {
    const [a, b, c] = [ys[i - 1], ys[i], ys[i + 1]];
    if (!isFinite(a + b + c)) continue;
    const peak = b >= a && b > c, valley = b <= a && b < c;
    if (!peak && !valley) continue;
    const x = minimize((t) => (peak ? -f(t) : f(t)), xs[i - 1], xs[i + 1]);
    const y = f(x);
    if (Math.abs(y - b) > 3 * Math.max(Math.abs(b - a), Math.abs(b - c)) + 1e-9) continue; // blowing up, not turning
    // Settle flat-bottomed searches onto round numbers such as x = 1.
    const round = Number(x.toFixed(6));
    add(Math.abs(f(round) - y) <= 1e-12 * Math.max(1, Math.abs(y)) ? round : x, y, peak ? 'peak' : 'valley');
  }
  for (const o of others) {
    if (o.kind !== 'y') continue;
    if (xs.every((x) => o.f({ x }) === f(x))) continue;
    zeros((x) => f(x) - o.f({ x }), (x) => add(x, f(x), 'cross'));
  }
  return out;
}
