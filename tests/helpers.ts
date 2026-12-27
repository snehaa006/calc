import { evaluate, Memory, Value } from '../src/engine/calc';
import { parse, Node, num } from '../src/engine/parse';
import { compile, Env } from '../src/engine/real';
import { Row, isTpl, toCells } from '../src/math/cells';
import { fracNode } from '../src/engine/exact';

export const mem = (angle: 'deg' | 'rad' = 'deg', extra: Partial<Memory> = {}): Memory => ({ angle, vars: {}, fns: {}, exact: {}, ...extra });
export const calc = (s: string, m = mem()): Value => evaluate(s, m).value;
export const real = (s: string, m = mem()): number => { const v = calc(s, m); if (v.k !== 'real') throw new Error(`${s} gave ${JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? String(x) : x))}`); return v.v; };
/** Flat text for a row of cells, for readable assertions. */
export function flat(r: Row): string {
  return r.map((c) => {
    if (!isTpl(c)) return c.c;
    const s = c.s.map(flat);
    if (c.f === 'frac') return `[${s[0]}/${s[1]}]`;
    if (c.f === 'sup') return `^{${s[0]}}`;
    if (c.f === 'sqrt') return `√{${s[0]}}`;
    if (c.f === 'abs') return `|${s[0]}|`;
    return `${c.f}{${s.join(';')}}`;
  }).join('');
}
export const show = (n: Node) => flat(toCells(n));
export const shown = (s: string, m = mem()): string => {
  const v = calc(s, m);
  if (v.k === 'algebra') return show(v.node);
  if (v.k === 'real') return v.exact ? show(fracNode(v.exact)) : v.nice ? show(v.nice) : String(v.v);
  if (v.k === 'roots') return v.solved.roots.map((r) => (r.node ? show(r.node) : r.im ? `${r.re.toFixed(4)}${r.im < 0 ? '-' : '+'}${Math.abs(r.im).toFixed(4)}i` : r.re.toFixed(6))).join(', ') || v.solved.note!;
  return JSON.stringify(v);
};
export const at = (n: Node, vars: Record<string, number>, env: Env = { angle: 'rad', vars: {}, fns: {} }) => compile(n, env)(vars);
export { parse, num };
