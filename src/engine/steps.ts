/** Step-by-step working: collapse every innermost operation at once, over and over. */
import { Node, bin, inlineFns, mapNode, neg, num } from './parse';
import { Frac, evalExact, fnum, fracNode, isInt } from './exact';
import { Env, compile } from './real';
import type { Line } from './solve';
import { key } from './symbolic';

const isLeaf = (n: Node): boolean => n.t === 'num' || (n.t === 'neg' && isLeaf(n.a)) || isFraction(n);
/** A finished fraction like 3/4 counts as a value, not as work still to do. */
const isFraction = (n: Node): boolean => n.t === 'bin' && !!n.done;

function leaf(x: number, f: Frac | null): Node {
  if (f && !isInt(f) && f.d <= BigInt(1000) && !terminating(f)) {
    const node = fracNode(f);
    const done = (m: Node): Node => (m.t === 'bin' ? { ...m, done: true } : m.t === 'neg' ? neg(done(m.a)) : m);
    return done(node);
  }
  if (f && isInt(f) && f.n.toString().length <= 24) return fracNode(f);
  const r = Number(x.toPrecision(8));
  return r < 0 ? neg(num(-r, plain(-r))) : num(r, plain(r));
}
const plain = (r: number) => (r !== 0 && (r >= 1e12 || r < 1e-6) ? r.toExponential().replace('+', '') : String(r));
const terminating = (f: Frac) => { let d = f.d; for (const p of [BigInt(2), BigInt(5)]) while (d % p === BigInt(0)) d /= p; return d === BigInt(1); };

export function reductions(node: Node, env: Env & { exact?: Record<string, Frac> }): Line[] {
  let cur = inlineFns(node, env.fns);
  const lines: Line[] = [{ math: cur }];
  const seen = new Set([key(cur)]);

  const value = (n: Node): Node | null => {
    const f = evalExact(n, env.exact ?? {});
    const x = f ? fnum(f) : compile(n, env)({});
    return Number.isNaN(x) || !isFinite(x) ? null : leaf(x, f);
  };
  let stuck = false;
  const pass = (n: Node): Node => {
    if (isLeaf(n)) return n;
    if (n.t === 'var') { const v = value(n); if (!v) stuck = true; return v ?? n; }
    if (n.t === 'bind') { const v = value(n); if (!v) stuck = true; return v ?? n; }
    const kids = n.t === 'bin' ? [n.a, n.b] : n.t === 'neg' ? [n.a] : n.t === 'call' ? n.args : null;
    if (!kids) { stuck = true; return n; }
    // a ± b% reads b% together with a.
    if (n.t === 'bin' && n.b.t === 'call' && n.b.f === 'pct' && (n.op === '+' || n.op === '-') && isLeaf(n.a) && isLeaf(n.b.args[0])) {
      const part = value(bin('/', bin('*', n.a, n.b.args[0]), num(100)));
      return part ? bin(n.op, n.a, part) : n;
    }
    if (kids.every(isLeaf)) { const v = value(n); if (!v) stuck = true; return v ?? n; }
    return mapNode(n, pass);
  };
  for (let i = 0; i < 24 && !isLeaf(cur) && !stuck; i++) {
    cur = pass(cur);
    const id = key(cur);
    if (seen.has(id)) continue;
    seen.add(id);
    lines.push({ math: cur });
  }
  return lines.length > 1 ? lines : [];
}
