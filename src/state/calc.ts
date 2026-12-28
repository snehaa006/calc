/** Everything the Calculate screen remembers. */
import { createStore } from './store';
import { getDoc, setDoc, setHasAnswer } from './fields';
import { Memory, evaluate } from '../engine/calc';
import { CalcError, Node } from '../engine/parse';
import { Angle } from '../engine/real';
import { Row, toCells, toText } from '../math/cells';
import { Shown, present, numberRow } from '../math/present';
import { emptyDoc } from '../math/editor';
import { fnum, frac } from '../engine/exact';
import type { FnDef } from '../engine/parse';
import { bus } from '../fx/bus';
import { buzz, cheer } from '../fx/tick';
import { nextNumber, perform } from './stage';
import { chaosNow } from './look';

export type StepLine = { text?: string; row?: Row };
/** `number` is what directed this sum's performance; the same number plays it again. */
export type Entry = Shown & { id: number; row: Row; steps: StepLine[]; flipped?: boolean; number?: number | string };
type State = {
  /** The sum being performed right now. */
  show: { id: number } | null;
  angle: Angle; history: Entry[]; error: string | null; next: number;
  /** Numbers by letter, with exact fractions kept as "n/d" text so they survive saving. */
  vars: Record<string, number>; exact: Record<string, string>; fns: Record<string, FnDef>;
};
export const calcStore = createStore<State>({ show: null, angle: 'deg', history: [], error: null, next: 1, vars: {}, exact: {}, fns: {} }, { key: 'calc', pick: ({ error: _, show: _s, history, ...s }) => ({ ...s, history: history.slice(-40) }) });
setHasAnswer(() => 'Ans' in calcStore.get().vars);

export function memoryNow(): Memory {
  const { angle, vars, exact, fns } = calcStore.get();
  return { angle, vars, fns, exact: Object.fromEntries(Object.entries(exact).map(([k, s]) => { const [n, d] = s.split('/'); return [k, frac(BigInt(n), BigInt(d))]; })) };
}

export function enter() {
  const row = getDoc('calc').row;
  const { history, next } = calcStore.get();
  const text = toText(row);
  if (!text) return;
  try {
    const mem = memoryNow();
    const out = evaluate(text, mem);
    const shown = present(out.value, out.assign);
    if (out.note && !shown.note) shown.note = out.note;
    const steps: StepLine[] = out.steps().map((l) => ({ text: l.text, row: l.math && toCells(l.math as Node) }));
    // One number per sum. It decides everything about how this one is performed.
    const calm = chaosNow() === 'calm', entry: Entry = { ...shown, id: next, row, steps, number: calm ? undefined : nextNumber() };
    const patch: Partial<State> = { history: [...history.slice(-60), entry], next: next + 1, error: null, show: calm ? null : { id: next } };
    const v = out.value;
    if (v.k === 'define') patch.fns = { ...calcStore.get().fns, [v.name]: { params: v.params, body: v.body } };
    if (v.k === 'real' && isFinite(v.v)) {
      const names = out.assign ? ['Ans', out.assign] : ['Ans'];
      const vars = { ...mem.vars }, exact = { ...calcStore.get().exact };
      for (const n of names) { vars[n] = v.v; if (v.exact && v.exact.n.toString().length < 400) exact[n] = `${v.exact.n}/${v.exact.d}`; else delete exact[n]; }
      patch.vars = vars; patch.exact = exact;
    }
    calcStore.set(patch);
    setDoc('calc', emptyDoc);
    const done = () => { calcStore.set({ show: null }); bus.emit('answer', { x: 0, y: 0 }); };
    if (calm) { cheer(); done(); } else perform({ number: entry.number!, sum: row, lines: shown.lines, note: shown.note, value: v.k === 'real' && !out.assign ? v.v : null }, done);
  } catch (e) {
    buzz(); bus.emit('oops', null);
    calcStore.set({ error: e instanceof CalcError ? e.message : "I couldn't work that out" });
  }
}

export const replay = (h: Entry) => { if (h.number) perform({ number: h.number, sum: h.row, lines: h.lines, note: h.note, value: null }); };
export const flipEntry = (id: number) => calcStore.set((s) => ({ history: s.history.map((h) => (h.id === id && h.alt ? { ...h, flipped: !h.flipped } : h)) }));
export function flipLast() { const h = calcStore.get().history; if (h.length) flipEntry(h[h.length - 1].id); }

/** M+, M− and MC work on the last answer. */
export function memory(act: 'mplus' | 'mminus' | 'mclear') {
  const { vars, exact } = calcStore.get();
  const v = { ...vars }, x = { ...exact };
  if (act === 'mclear') { delete v.M; delete x.M; calcStore.set({ vars: v, exact: x }); return; }
  if (!('Ans' in v)) return;
  const parts = (k: string) => { const [n, d] = (x[k] ?? '').split('/'); return n ? frac(BigInt(n), BigInt(d)) : null; };
  const a = 'M' in v ? parts('M') : frac(0), b = parts('Ans'), sg = act === 'mplus' ? 1 : -1;
  if (a && b) { const f = frac(a.n * b.d + BigInt(sg) * b.n * a.d, a.d * b.d); v.M = fnum(f); x.M = `${f.n}/${f.d}`; }
  else { v.M = (v.M ?? 0) + sg * v.Ans; delete x.M; }
  calcStore.set({ vars: v, exact: x });
}
export { numberRow };
