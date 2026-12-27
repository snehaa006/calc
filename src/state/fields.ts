/** All math fields on every screen share one keypad, so their text lives in one place. */
import { useEffect } from 'react';
import { createStore, useStore } from './store';
import { Doc, Path, backspace, docOf, emptyDoc, insert, insertTemplate, left, right, typeChar } from '../math/editor';
import { Row, Tpl, chars, toText } from '../math/cells';

export type Kind = 'calc' | 'graph' | 'algebra' | 'number' | 'hex';
export type Act =
  | { do: 'type'; cells: Row; inside?: { path: Path; pos: number } }
  | { do: 'tpl'; f: Tpl }
  | { do: 'char'; c: string }
  | { do: 'del' | 'clear' | 'left' | 'right' | 'enter' };

type State = { docs: Record<string, Doc>; focus: string | null; kind: Kind };
export const fields = createStore<State>({ docs: {}, focus: null, kind: 'calc' }, { key: 'fields', pick: (s) => ({ docs: Object.fromEntries(Object.entries(s.docs).map(([k, d]) => [k, docOf(d.row)])) }) });
const enters: Record<string, () => void> = {};
/** Where each field sits on screen, so pages can scroll it into view. */
export const fieldNodes: Record<string, { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => void } | null> = {};

export const getDoc = (id: string) => fields.get().docs[id] ?? emptyDoc;
export const setDoc = (id: string, d: Doc) => fields.set((s) => ({ docs: { ...s.docs, [id]: d } }));
export const setRow = (id: string, row: Row) => setDoc(id, docOf(row));
export const dropDoc = (id: string) => fields.set((s) => { const { [id]: _, ...docs } = s.docs; return { docs, focus: s.focus === id ? null : s.focus }; });
export const focusField = (id: string, kind: Kind) => fields.set({ focus: id, kind });
export const blur = () => { if (fields.get().focus) fields.set({ focus: null }); };

export const useDoc = (id: string) => useStore(fields, (s) => s.docs[id] ?? emptyDoc);
export const useText = (id: string) => toText(useDoc(id).row);
export const useFocused = (id: string) => useStore(fields, (s) => s.focus === id);
/** Texts of several fields; re-renders when any of them changes. */
export const useTexts = (ids: string[]) => useStore(fields, (s) => ids.map((id) => toText((s.docs[id] ?? emptyDoc).row)).join('\n')).split('\n');

export function useEnter(id: string, f: () => void) {
  useEffect(() => { enters[id] = f; return () => { if (enters[id] === f) delete enters[id]; }; });
}

const OPERATORS = /^[+−×÷!%Ⓒ]$/;

export function press(act: Act) {
  const { focus, kind } = fields.get();
  if (!focus) return;
  let d = getDoc(focus);
  if (act.do === 'enter') { enters[focus]?.(); return; }
  // On an empty line, an operator carries on from the last answer.
  if (kind === 'calc' && !d.row.length && hasAnswer()) {
    const first = act.do === 'type' ? act.cells[0] : act.do === 'char' ? { c: ({ '*': '×', '-': '−', '/': '÷' } as Record<string, string>)[act.c] ?? act.c } : null;
    const starts = act.do === 'tpl' ? act.f === 'frac' || act.f === 'sup' : !!first && ('c' in first ? OPERATORS.test(first.c) || first.c === '^' : first.f === 'sup');
    if (starts) d = insert(d, chars1('Ans'));
  }
  switch (act.do) {
    case 'type': d = insert(d, act.cells, act.inside); break;
    case 'tpl': d = insertTemplate(d, act.f); break;
    case 'char': d = typeChar(d, act.c); break;
    case 'del': d = backspace(d); break;
    case 'clear': d = emptyDoc; break;
    case 'left': d = left(d); break;
    case 'right': d = right(d); break;
  }
  setDoc(focus, d);
}
const chars1 = (s: string): Row => [{ c: s }];
let hasAnswer = () => false;
export const setHasAnswer = (f: () => boolean) => { hasAnswer = f; };
export { chars };
