import { createStore } from './store';
import { appStore } from './app';
import { blur, setRow } from './fields';
import { chars } from '../math/cells';
import { trickById } from '../tricks/library';
import type { Group } from '../tricks/types';
import type { Kind } from '../tricks/abacus';

export type Mode = 'learn' | 'watch' | 'play' | 'flash';
type State = {
  /** The trick or place being shown, the subject being browsed, and what's in the search box. */
  open: string | null; topic: Group | 'all' | null; find: string;
  lessons: string[]; lesson: string; mode: Mode; abacus: Kind; best: number; flashBest: number;
};
export const trickStore = createStore<State>({ open: null, topic: null, find: '', lessons: [], lesson: 'beads', mode: 'learn', abacus: 'soroban', best: 0, flashBest: 0 }, { key: 'tricks', pick: ({ find: _f, topic: _t, ...s }) => s });

export const fieldId = (id: string, i: number) => `tk-${id}-${i}`;
export const plainRow = (n: number) => chars(String(n).replace('-', '−'));
export function openTrick(id: string, args?: number[]) {
  const t = trickById(id);
  if (t) (args ?? t.start).forEach((v, i) => setRow(fieldId(id, i), plainRow(v)));
  blur();
  trickStore.set({ open: id });
  if (appStore.get().tab !== 'tricks') appStore.set({ tab: 'tricks' });
}
export const closeTrick = () => { blur(); trickStore.set({ open: null }); };
