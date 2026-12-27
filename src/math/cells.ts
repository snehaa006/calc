/** What an expression looks like on screen: a row of cells, where some cells hold rows of their own. */
import type { Node } from '../engine/parse';

export type Tpl = 'frac' | 'sup' | 'sqrt' | 'root' | 'abs' | 'logb' | 'int' | 'sum' | 'prod' | 'deriv';
export type Cell = { c: string } | { f: Tpl; s: Cell[][] };
export type Row = Cell[];

export const isTpl = (c: Cell | undefined): c is { f: Tpl; s: Cell[][] } => !!c && 'f' in c;

/** Slots of each template in reading order; the first listed is where the cursor lands. */
export const SLOTS: Record<Tpl, number> = { frac: 2, sup: 1, sqrt: 1, root: 2, abs: 1, logb: 2, int: 4, sum: 4, prod: 4, deriv: 3 };

/** Row -> text the parser reads. */
export function toText(row: Row): string {
  return row.map((c, i) => {
    // The space keeps a·sin apart from asin.
    const next = row[i + 1];
    if (!isTpl(c)) return next && !isTpl(next) && /[a-zA-Z]$/.test(c.c) && /^[a-zA-Z]/.test(next.c) ? `${c.c} ` : isTpl(next) && /[a-zA-Z]$/.test(c.c) && next.f !== 'sup' ? `${c.c} ` : c.c;
    const [a, b, d, e] = c.s.map(toText);
    switch (c.f) {
      case 'frac': return `((${a})/(${b}))`;
      case 'sup': return `^(${a})`;
      case 'sqrt': return `sqrt(${a})`;
      case 'root': return `root(${a},${b})`;
      case 'abs': return `abs(${a})`;
      case 'logb': return `logb(${a},${b})`;
      case 'int': return `∫(${e || 'x'},${a},${b},${d})`; // lo, hi, body, variable
      case 'sum': return `Σ(${a || 'n'},${b},${d},${e})`; // variable, lo, hi, body
      case 'prod': return `Π(${a || 'n'},${b},${d},${e})`;
      case 'deriv': return `δ(${a || 'x'},${b}${d ? `,${d}` : ''})`; // variable, body, at
    }
  }).join('');
}

/** Rough width of a row in characters, for choosing a size that fits. */
export const span = (r: Row): number => r.reduce((n, c) => n + (isTpl(c) ? (c.f === 'frac' ? Math.max(...c.s.map(span)) : c.f === 'sup' ? span(c.s[0]) * 0.7 : 1 + c.s.reduce((m, q) => m + span(q), 0)) : c.c.length), 0);
/** Largest size up to `max` that keeps the row on one line of a phone, but never below `min`. */
export const fit = (r: Row, max: number, min: number, room = 340) => Math.max(min, Math.min(max, room / 0.6 / Math.max(1, span(r))));

export const chars = (s: string): Row => [...s].map((c) => ({ c }));
const c = (s: string): Cell => ({ c: s });
const paren = (r: Row): Row => [c('('), ...r, c(')')];

const PREC: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };
const prec = (n: Node): number =>
  n.t === 'cmp' || n.t === 'cond' ? 0 : n.t === 'bin' ? (n.op === '/' ? 5 : PREC[n.op]) : n.t === 'neg' ? 1.5
    : n.t === 'num' ? (n.v < 0 || n.s.startsWith('-') ? 1.5 : 9) : n.t === 'call' && (n.f === 'nCr' || n.f === 'nPr' || n.f === 'mod') ? 2 : 9;

function numberRow(s: string): Row {
  const [m, e] = s.replace('+', '').split('e');
  const base = chars(m.replace('-', '−'));
  return e ? [...base, c('×'), c('1'), c('0'), { f: 'sup', s: [chars(e.replace('-', '−'))] }] : base;
}

/** Syntax tree -> cells, for showing answers and working. */
export function toCells(n: Node): Row {
  const wrap = (m: Node, min: number) => (prec(m) < min ? paren(toCells(m)) : toCells(m));
  switch (n.t) {
    case 'num': return numberRow(n.s);
    case 'var': return n.n.length > 1 && n.n !== 'Ans' ? chars(n.n.replace('_', '')) : [c(n.n)];
    case 'neg': return [c('−'), ...wrap(n.a, 2)];
    case 'bin': {
      if (n.op === '/') return [{ f: 'frac', s: [toCells(n.a), toCells(n.b)] }];
      if (n.op === '^') {
        // sin(x)² reads better as sin²(x)
        if (n.a.t === 'call' && /^(sin|cos|tan|sec|csc|cot|sinh|cosh|tanh|ln|log)$/.test(n.a.f) && n.b.t === 'num' && n.b.v > 0) {
          return [c(n.a.f), { f: 'sup', s: [toCells(n.b)] }, ...paren(toCells(n.a.args[0]))];
        }
        const base = n.a.t === 'bin' || n.a.t === 'neg' || prec(n.a) < 9 ? paren(toCells(n.a)) : toCells(n.a);
        return [...base, { f: 'sup', s: [toCells(n.b)] }];
      }
      const a = wrap(n.a, PREC[n.op]);
      const b = wrap(n.b, n.op === '+' ? 1 : n.op === '-' ? 1.6 : 2.1);
      if (n.op === '*') {
        const tail = a[a.length - 1], head = b[0];
        const digitTail = !!tail && !isTpl(tail) && /[\d.]/.test(tail.c);
        const headNum = isTpl(head) ? head.f === 'frac' : /[\d.]/.test(head.c);
        const tight = isTpl(head) ? !headNum || !digitTail : !headNum;
        // 2x, 3√2 and x·sin(x) sit together; 2×3 needs its sign.
        return tight && !(isTpl(tail) && tail.f === 'frac' && headNum) ? [...a, ...b] : [...a, c('×'), ...b];
      }
      return [...a, c(n.op === '-' ? '−' : '+'), ...b];
    }
    case 'call': {
      const args = n.args.map(toCells);
      switch (n.f) {
        case 'sqrt': return [{ f: 'sqrt', s: args }];
        case 'cbrt': return [{ f: 'root', s: [[c('3')], args[0]] }];
        case 'root': return [{ f: 'root', s: args }];
        case 'abs': return [{ f: 'abs', s: args }];
        case 'logb': return [{ f: 'logb', s: args }];
        case '±': return [...args[0], c('±'), ...args[1]];
        case 'fact': return [...wrap(n.args[0], 9), c('!')];
        case 'pct': return [...wrap(n.args[0], 9), c('%')];
        case 'deg': return [...wrap(n.args[0], 9), c('°')];
        case 'nCr': case 'nPr': return [...wrap(n.args[0], 4), c(n.f === 'nCr' ? 'Ⓒ' : 'Ⓟ'), ...wrap(n.args[1], 4)];
        case 'mod': return [...wrap(n.args[0], 4), c('mod'), ...wrap(n.args[1], 4)];
      }
      // fall through to the shared "name(args)" form
    }
    // eslint-disable-next-line no-fallthrough
    case 'user': {
      const inside = n.args.flatMap((a, i) => (i ? [c(','), ...toCells(a)] : toCells(a)));
      return [c(n.f), ...(n.t === 'user' ? chars("'".repeat(n.primes)) : []), ...paren(inside)];
    }
    case 'cmp': return n.args.flatMap((a, i) => (i ? [c(n.ops[i - 1]), ...toCells(a)] : toCells(a)));
    case 'tuple': return paren(n.items.flatMap((a, i) => (i ? [c(','), ...toCells(a)] : toCells(a))));
    case 'cond': return [...toCells(n.body), c('{'), ...n.conds.flatMap((a, i) => (i ? [c(','), ...toCells(a)] : toCells(a))), c('}')];
    case 'bind': {
      const v = [c(n.v)], body = n.f === 'deriv' ? toCells(n.body) : wrap(n.body, 2), lo = n.lo ? toCells(n.lo) : [], hi = n.hi ? toCells(n.hi) : [];
      if (n.f === 'int') return [{ f: 'int', s: [lo, hi, body, v] }];
      if (n.f === 'deriv') return [{ f: 'deriv', s: [v, body, lo] }];
      return [{ f: n.f, s: [v, lo, hi, body] }];
    }
  }
}
