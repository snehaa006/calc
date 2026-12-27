/** The one entry point for the Calculate screen: work out what was typed, whatever it is. */
import { CalcError, FnDef, Node, children, freeVars, inlineFns, parse, uses } from './parse';
import { Env, compile } from './real';
import { evalComplex } from './complex';
import { Frac, evalExact, fnum, recognize } from './exact';
import { cancel, resolveCalculus, simplify, coefficients } from './symbolic';
import { Interval, Line, Solved, solveEquation, solveInequality } from './solve';
import { reductions } from './steps';

export type Value =
  | { k: 'real'; v: number; exact: Frac | null; nice: Node | null }
  | { k: 'complex'; re: number; im: number }
  | { k: 'bool'; v: boolean }
  | { k: 'algebra'; node: Node }
  | { k: 'roots'; solved: Solved }
  | { k: 'intervals'; v: string; set: Interval[] }
  | { k: 'define'; name: string; params: string[]; body: Node };

export type Outcome = { value: Value; assign?: string; steps: () => Line[]; note?: string };
export type Memory = Env & { exact: Record<string, Frac> };

const DEFINE = /^([a-zA-Z])\(([a-zA-Z](?:,[a-zA-Z])*)\)=(?!$)(.+)$/;
const RESERVED = new Set(['x', 'y', 'z', 'e', 'i']);

export function readDefinition(text: string, fns: Set<string>): { name: string; def: FnDef } | null {
  const m = DEFINE.exec(text);
  if (!m || RESERVED.has(m[1])) return null;
  const params = m[2].split(',');
  if (new Set(params).size !== params.length || params.some((q) => q === m[1])) return null;
  return { name: m[1], def: { params, body: parse(m[3], { fns }) } };
}

const TRIG = /^a?(sin|cos|tan|sec|csc|cot)$/;
const hasTrig = (n: Node) => uses(n, (m) => m.t === 'call' && TRIG.test(m.f));

export function evaluate(text: string, mem: Memory): Outcome {
  // Calculus on sin, cos and tan only works out in radians, whatever the angle setting says.
  if (mem.angle !== 'rad' && /[∫δ]/.test(text)) {
    const n = inlineFns(parse(text, { fns: new Set(Object.keys(mem.fns)) }), mem.fns);
    if (uses(n, (m) => m.t === 'bind' && (m.f === 'int' || m.f === 'deriv') && hasTrig(m.body))) return { ...work(text, { ...mem, angle: 'rad' }), note: 'Angles taken in radians here' };
  }
  return work(text, mem);
}

function work(text: string, mem: Memory): Outcome {
  const fns = new Set(Object.keys(mem.fns));
  const def = readDefinition(text, fns);
  if (def) {
    if (uses(def.def.body, (n) => n.t === 'user' && n.f === def.name)) throw new CalcError(`${def.name} can't use itself`);
    return { value: { k: 'define', name: def.name, params: def.def.params, body: def.def.body }, steps: () => [] };
  }
  const node = parse(text, { fns });

  if (node.t === 'cmp') {
    const [lhs, rhs] = node.args;
    const unknown = [...freeVars(inlineFns(node, mem.fns))].filter((v) => !(v in mem.vars) || RESERVED.has(v));
    if (node.ops.length === 1 && node.ops[0] === '=') {
      const settable = lhs.t === 'var' && !RESERVED.has(lhs.n) && lhs.n !== 'Ans' && !freeVars(rhs).has(lhs.n);
      if (settable && [...freeVars(inlineFns(rhs, mem.fns))].every((v) => v in mem.vars)) return { ...number(rhs, mem), assign: lhs.n };
      if (unknown.length) {
        const v = unknown.includes('x') ? 'x' : unknown[0];
        const solved = solveEquation(node, v, mem);
        return { value: { k: 'roots', solved }, steps: () => solved.steps };
      }
    } else if (unknown.length === 1) {
      return { value: { k: 'intervals', v: unknown[0], set: solveInequality(node, unknown[0], mem) }, steps: () => [] };
    }
    if (unknown.length) throw new CalcError(`${unknown.join(' and ')} have no value yet`);
    return { value: { k: 'bool', v: compile(node, mem)({}) === 1 }, steps: () => [] };
  }

  const plain = inlineFns(node, mem.fns);
  const symbolic = uses(plain, (n) => n.t === 'bind' && !n.lo) || [...freeVars(plain)].some((v) => !(v in mem.vars));
  if (symbolic) {
    let out = simplify(resolveCalculus(plain, mem.angle));
    // Multiply out polynomials, but leave things like 1/(x+1) alone.
    const vs = [...freeVars(out)];
    if (vs.length === 1 && coefficients(out, vs[0]) && !uses(plain, (n) => n.t === 'bind')) out = simplify(out, true);
    if (vs.length === 1) out = cancel(out, vs[0]);
    if (![...freeVars(out)].length) return number(out, mem);
    return { value: { k: 'algebra', node: out }, steps: () => [] };
  }
  return number(node, mem);
}

function number(node: Node, mem: Memory): Outcome {
  if (node.t === 'tuple') throw new CalcError('Points like (1, 2) belong on the graph');
  const steps = () => reductions(node, mem);
  const exact = evalExact(node, mem.exact, mem.fns);
  if (exact) return { value: { k: 'real', v: fnum(exact), exact, nice: null }, steps };

  const usesI = uses(node, (n) => n.t === 'var' && n.n === 'i' && !('i' in mem.vars));
  const x = usesI ? NaN : compile(node, mem)({});
  if (!Number.isNaN(x)) {
    if (!isFinite(x) && !uses(node, (n) => n.t === 'var' && n.n === '∞')) throw new CalcError('That number is too big to show');
    const random = uses(node, (n) => n.t === 'call' && n.f.startsWith('rand'));
    return { value: { k: 'real', v: x, exact: null, nice: random ? null : recognize(x) }, steps: random ? () => [] : steps };
  }
  const why = reason(node, mem);
  if (why) throw new CalcError(why);
  let z;
  try { z = evalComplex(node, mem); } catch (e) { if (usesI) throw e; }
  if (z && isFinite(z.re) && isFinite(z.im)) {
    if (z.im === 0) return { value: { k: 'real', v: z.re, exact: null, nice: recognize(z.re) }, steps: () => [] };
    return { value: { k: 'complex', re: z.re, im: z.im }, steps: () => [] };
  }
  if (uses(node, (n) => n.t === 'bind' && n.f === 'int')) throw new CalcError("That integral doesn't settle on a number");
  if (uses(node, (n) => n.t === 'bind' && n.f === 'sum')) throw new CalcError("That sum doesn't settle on a number");
  throw new CalcError('That has no defined value');
}

/** Say what went wrong in plain words. */
function reason(n: Node, mem: Memory): string | null {
  const val = (m: Node) => { try { return compile(m, mem)({}); } catch { return NaN; } };
  if (n.t === 'bind') return null;
  for (const c of children(n)) { const r = reason(c, mem); if (r) return r; }
  if (n.t === 'bin' && n.op === '/' && val(n.b) === 0) return "Can't divide by zero";
  if (n.t === 'bin' && n.op === '^' && val(n.a) === 0) { const p = val(n.b); if (p === 0) return '0⁰ has no agreed value'; if (p < 0) return "Can't divide by zero"; }
  if (n.t === 'call') {
    const x = n.args.length ? val(n.args[n.args.length - 1]) : NaN;
    if (['tan', 'sec', 'csc', 'cot'].includes(n.f) && !Number.isNaN(x) && Number.isNaN(val(n))) return `${n.f} is undefined at that angle`;
    if (['ln', 'log', 'logb'].includes(n.f) && x === 0) return `${n.f === 'logb' ? 'log' : n.f} of 0 is undefined`;
    if (n.f === 'fact' && x < 0 && Number.isInteger(x)) return 'Factorials need 0 or a positive number';
    if (['nCr', 'nPr', 'gcd', 'lcm'].includes(n.f) && n.args.every((a) => !Number.isNaN(val(a))) && Number.isNaN(val(n))) return `${n.f} needs whole numbers, 0 or more`;
    if (n.f === 'mod' && x === 0) return "Can't divide by zero";
  }
  return null;
}

