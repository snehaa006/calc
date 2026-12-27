/** Turns a computed value into rows of math for the display. */
import { Row, chars, toCells } from './cells';
import type { Value } from '../engine/calc';
import type { Root, Interval } from '../engine/solve';
import { allDigits, formatExact, formatNumber } from '../engine/format';
import { fracNode, isInt, recognize } from '../engine/exact';

export type Shown = { lines: Row[]; alt?: Row[]; note?: string; digits?: string };

const DOWN: Record<string, string> = { '⁻': '−', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
/** "1.5×10²⁰" as cells, with a real exponent. */
export function textRow(s: string): Row {
  const m = /^(.*×10)([⁻⁰¹²³⁴-⁹]+)$/.exec(s);
  return m ? [...chars(m[1]), { f: 'sup', s: [chars([...m[2]].map((c) => DOWN[c]).join(''))] }] : chars(s);
}
export const numberRow = (x: number, digits = 12): Row => textRow(formatNumber(x, digits));
const eq = (name: string, r: Row): Row => [{ c: name }, { c: '=' }, ...r];

function complexRow(re: number, im: number): Row {
  const a = Math.abs(im), unit: Row = [...(a === 1 ? [] : numberRow(a, 10)), { c: 'i' }];
  if (re === 0) return im < 0 ? [{ c: '−' }, ...unit] : unit;
  return [...numberRow(re, 10), { c: im < 0 ? '−' : '+' }, ...unit];
}

export function rootRow(name: string, r: Root): Row { return eq(name, r.im ? complexRow(r.re, r.im) : numberRow(r.re)); }
export function rootsShown(name: string, roots: Root[]): { lines: Row[]; alt?: Row[] } {
  const exact = roots.map((r) => eq(name, r.node ? toCells(r.node) : rootRow(name, r).slice(2)));
  if (roots.every((r) => Number.isNaN(r.re))) return { lines: exact };
  const plain = roots.map((r) => rootRow(name, r));
  const differs = JSON.stringify(plain) !== JSON.stringify(exact) && roots.some((r) => r.node && !(r.im === 0 && Number.isInteger(r.re)));
  return differs ? { lines: exact, alt: plain } : { lines: plain };
}

export function intervalRow(v: string, s: Interval): Row {
  const x: Row = [{ c: v }], lo = numberish(s.lo), hi = numberish(s.hi);
  if (s.lo === s.hi) return eq(v, lo);
  if (s.lo === -Infinity) return [...x, { c: s.hiIn ? '≤' : '<' }, ...hi];
  if (s.hi === Infinity) return [...x, { c: s.loIn ? '≥' : '>' }, ...lo];
  return [...lo, { c: s.loIn ? '≤' : '<' }, ...x, { c: s.hiIn ? '≤' : '<' }, ...hi];
}
const numberish = (x: number): Row => { const n = recognize(x); return n ? toCells(n) : numberRow(x); };

export function present(v: Value, assign?: string): Shown {
  const name = (r: Row): Row => (assign ? eq(assign, r) : r);
  switch (v.k) {
    case 'real': {
      if (v.exact && isInt(v.exact)) return { lines: [name(textRow(formatExact(v.exact)!))], digits: (v.exact.n.toString().length > 22 && allDigits(v.exact)) || undefined };
      const node = v.exact && v.exact.d.toString().length <= 9 ? fracNode(v.exact) : v.nice;
      return { lines: [name(numberRow(v.v))], alt: node ? [name(toCells(node))] : undefined };
    }
    case 'complex': {
      const re = recognize(v.re), im = recognize(Math.abs(v.im));
      const alt = re || im ? [...(v.re === 0 ? [] : re ? toCells(re) : numberRow(v.re, 10)), ...(v.im < 0 ? [{ c: '−' }] : v.re === 0 ? [] : [{ c: '+' }]), ...(im ? toCells(im) : Math.abs(v.im) === 1 ? [] : numberRow(Math.abs(v.im), 10)), { c: 'i' }] : undefined;
      return { lines: [complexRow(v.re, v.im)], alt: alt && [alt] };
    }
    case 'bool': return { lines: [chars('')], note: v.v ? 'True' : 'False' };
    case 'algebra': return { lines: [toCells(v.node)] };
    case 'roots': return { ...rootsShown(v.solved.v, v.solved.roots), note: v.solved.note };
    case 'intervals': {
      if (!v.set.length) return { lines: [], note: `No ${v.v} makes this true` };
      if (v.set.length === 1 && v.set[0].lo === -Infinity && v.set[0].hi === Infinity) return { lines: [], note: `True for every ${v.v}` };
      return { lines: v.set.map((s) => intervalRow(v.v, s)) };
    }
    case 'define': return { lines: [], note: `Saved. Try ${v.name}(${v.params.map(() => '2').join(', ')})` };
  }
}
