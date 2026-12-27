/** Editing rules for a math field: a row of cells plus a cursor that can sit inside any box. */
import { Cell, Row, Tpl, chars, isTpl } from './cells';
import { FUNCTIONS } from '../engine/parse';

export type Path = [cell: number, slot: number][];
export type Doc = { row: Row; path: Path; pos: number };

export const emptyDoc: Doc = { row: [], path: [], pos: 0 };
export const docOf = (row: Row): Doc => ({ row, path: [], pos: row.length });

export function rowAt(row: Row, path: Path): Row {
  return path.reduce<Row>((r, [i, s]) => (r[i] as { s: Row[] }).s[s], row);
}
function withRow(row: Row, path: Path, next: Row): Row {
  if (!path.length) return next;
  const [[i, s], ...rest] = path;
  return row.map((c, k) => (k === i && isTpl(c) ? { ...c, s: c.s.map((r, j) => (j === s ? withRow(r, rest, next) : r)) } : c));
}
const edit = (d: Doc, row: Row, pos: number): Doc => ({ row: withRow(d.row, d.path, row), path: d.path, pos });

const DEFAULTS: Partial<Record<Tpl, Row[]>> = { int: [[], [], [], [{ c: 'x' }]], sum: [[{ c: 'n' }], [], [], []], prod: [[{ c: 'n' }], [], [], []], deriv: [[{ c: 'x' }], [], []] };
const FIRST: Partial<Record<Tpl, number>> = { sum: 1, prod: 1, deriv: 1 };
/** Which box to step back into from the right. */
const BODY: Partial<Record<Tpl, number>> = { int: 2, deriv: 1 };
const COUNT: Record<Tpl, number> = { frac: 2, sup: 1, sqrt: 1, root: 2, abs: 1, logb: 2, int: 4, sum: 4, prod: 4, deriv: 3 };

/** a, s, i, n means a·sin; the inverse is spelled arcsin. */
const WORDS = [...Object.keys(FUNCTIONS).filter((w) => !/^a(sin|cos|tan)/.test(w)), 'arcsin', 'arccos', 'arctan', 'pi', 'theta', 'inf'].sort((a, b) => b.length - a.length);
const TO_TPL: Record<string, Tpl> = { sqrt: 'sqrt', abs: 'abs', root: 'root' };
const TO_CHAR: Record<string, string> = { pi: 'π', theta: 'θ', inf: '∞', arcsin: 'asin', arccos: 'acos', arctan: 'atan' };

export function insert(d: Doc, cells: Row, inside?: { path: Path; pos: number }): Doc {
  const row = rowAt(d.row, d.path);
  const next = [...row.slice(0, d.pos), ...cells, ...row.slice(d.pos)];
  const out = edit(d, next, d.pos + cells.length);
  if (inside) return { ...out, path: [...d.path, ...inside.path.map(([i, s], k) => [k ? i : i + d.pos, s] as [number, number])], pos: inside.pos };
  const last = cells[cells.length - 1];
  return cells.length === 1 && !isTpl(last) && /^[a-zA-Z]$/.test(last.c) ? mergeWord(out) : out;
}

/** Typing s, i, n in turn makes the function sin. */
function mergeWord(d: Doc): Doc {
  const row = rowAt(d.row, d.path);
  for (const w of WORDS) {
    let i = d.pos, text = '';
    while (i > 0 && text.length < w.length) { const c = row[i - 1]; if (isTpl(c) || !/^[a-zA-Z]+$/.test(c.c)) break; text = c.c + text; i--; }
    if (text !== w || d.pos - i < 2) continue;
    const cut = edit(d, [...row.slice(0, i), ...row.slice(d.pos)], i);
    if (TO_TPL[w]) return insertTemplate(cut, TO_TPL[w]);
    return edit(cut, [...row.slice(0, i), { c: TO_CHAR[w] ?? w }, ...row.slice(d.pos)], i + 1);
  }
  return d;
}

const isFn = (c?: Cell) => !!c && !isTpl(c) && c.c in FUNCTIONS;

/** Where the thing just left of the cursor starts: a number, a letter group or a (bracket). */
function operandStart(row: Row, pos: number): number {
  let i = pos;
  while (i > 0) {
    const c = row[i - 1];
    if (isTpl(c)) { i--; continue; }
    if (c.c === ')') {
      let depth = 0, j = i - 1;
      for (; j >= 0; j--) { const q = row[j]; if (isTpl(q)) continue; if (q.c === ')') depth++; else if (q.c === '(' && --depth === 0) break; }
      if (j < 0) break;
      i = isFn(row[j - 1]) ? j - 1 : j;
      continue;
    }
    if (/^([\d.a-zA-Zα-ωπθ!%°'∞]|Ans)$/.test(c.c)) { i--; continue; }
    break;
  }
  return i;
}

export function insertTemplate(d: Doc, f: Tpl): Doc {
  const row = rowAt(d.row, d.path);
  const slots = DEFAULTS[f]?.map((r) => [...r]) ?? Array.from({ length: COUNT[f] }, (): Row => []);
  if (f === 'frac') {
    const from = operandStart(row, d.pos);
    if (from < d.pos) {
      slots[0] = row.slice(from, d.pos);
      const next: Row = [...row.slice(0, from), { f, s: slots }, ...row.slice(d.pos)];
      return { row: withRow(d.row, d.path, next), path: [...d.path, [from, 1]], pos: 0 };
    }
  }
  return insert(d, [{ f, s: slots }], { path: [[0, FIRST[f] ?? 0]], pos: 0 });
}

export function backspace(d: Doc): Doc {
  const row = rowAt(d.row, d.path);
  if (d.pos > 0) {
    const c = row[d.pos - 1];
    if (isTpl(c)) {
      if (isBlank(c)) return edit(d, [...row.slice(0, d.pos - 1), ...row.slice(d.pos)], d.pos - 1);
      const s = BODY[c.f] ?? c.s.length - 1;
      return { row: d.row, path: [...d.path, [d.pos - 1, s]], pos: c.s[s].length };
    }
    const from = c.c === '(' && isFn(row[d.pos - 2]) ? d.pos - 2 : d.pos - 1;
    return edit(d, [...row.slice(0, from), ...row.slice(d.pos)], from);
  }
  if (!d.path.length) return d;
  const path = d.path.slice(0, -1), [i, s] = d.path[d.path.length - 1];
  const outer = rowAt(d.row, path), cell = outer[i] as { f: Tpl; s: Row[] };
  if (s > (FIRST[cell.f] ?? 0) && !isBlank(cell)) return { row: d.row, path: [...path, [i, s - 1]], pos: cell.s[s - 1].length };
  // At the front of the first box: dissolve it and keep what was inside.
  const defaults = DEFAULTS[cell.f];
  const kept = isBlank(cell) ? [] : cell.s.flatMap((r, k) => (defaults?.[k]?.length ? [] : r));
  return { row: withRow(d.row, path, [...outer.slice(0, i), ...kept, ...outer.slice(i + 1)]), path, pos: i };
}
const isBlank = (c: { f: Tpl; s: Row[] }) => c.s.every((r, k) => !r.length || (DEFAULTS[c.f]?.[k]?.length ?? 0) > 0);

export function right(d: Doc): Doc {
  const row = rowAt(d.row, d.path);
  if (d.pos < row.length) {
    return isTpl(row[d.pos]) ? { row: d.row, path: [...d.path, [d.pos, 0]], pos: 0 } : { ...d, pos: d.pos + 1 };
  }
  if (!d.path.length) return d;
  const path = d.path.slice(0, -1), [i, s] = d.path[d.path.length - 1];
  const cell = rowAt(d.row, path)[i] as { s: Row[] };
  return s + 1 < cell.s.length ? { row: d.row, path: [...path, [i, s + 1]], pos: 0 } : { row: d.row, path, pos: i + 1 };
}
export function left(d: Doc): Doc {
  const row = rowAt(d.row, d.path);
  if (d.pos > 0) {
    const c = row[d.pos - 1];
    return isTpl(c) ? { row: d.row, path: [...d.path, [d.pos - 1, c.s.length - 1]], pos: c.s[c.s.length - 1].length } : { ...d, pos: d.pos - 1 };
  }
  if (!d.path.length) return d;
  const path = d.path.slice(0, -1), [i, s] = d.path[d.path.length - 1];
  if (!s) return { row: d.row, path, pos: i };
  const cell = rowAt(d.row, path)[i] as { s: Row[] };
  return { row: d.row, path: [...path, [i, s - 1]], pos: cell.s[s - 1].length };
}

/** Plain typed text such as "x^2+1" or "sin(x)/2" -> cells, by typing it. */
export function typed(text: string): Row {
  let d = emptyDoc;
  for (const c of text) d = typeChar(d, c);
  return d.row;
}
/** One character from a hardware keyboard, with the same shortcuts as Desmos: / makes a fraction, ^ an exponent. */
export function typeChar(d: Doc, c: string): Doc {
  if (c === '/') return insertTemplate(d, 'frac');
  if (c === '^') return insertTemplate(d, 'sup');
  if (c === ' ') return d.path.length ? right(d) : d;
  if (c === '_' ) return d;
  if (c === ')' && d.path.length) {
    // ")" closes a bracket opened in this box, else it steps out of the box.
    const row = rowAt(d.row, d.path).slice(0, d.pos);
    const open = row.reduce((n, q) => n + (isTpl(q) ? 0 : q.c === '(' ? 1 : q.c === ')' ? -1 : 0), 0);
    if (open <= 0) return right({ ...d, pos: rowAt(d.row, d.path).length });
  }
  if (c === '(' && d.pos === 0 && d.path.length && !rowAt(d.row, d.path).length) {
    // "sqrt(" already opened its own box
    const cell = rowAt(d.row, d.path.slice(0, -1))[d.path[d.path.length - 1][0]];
    if (isTpl(cell) && ['sqrt', 'abs', 'root'].includes(cell.f)) return d;
  }
  const swap: Record<string, string> = { '*': '×', '-': '−' };
  return insert(d, chars(swap[c] ?? c));
}
