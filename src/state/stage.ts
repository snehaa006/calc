/** What is being performed right now. One stage, shared by sums and by names. */
import { createStore } from './store';
import { drawNumber } from '../fx/performance';
import { dealStore, take } from './deal';
import type { Row } from '../math/cells';
import type { Theme } from '../look/theme';

export type Act = {
  key: number;
  /** The number directing it, and how that number is written on stage. */
  number: number; label: string;
  /** Pieces that dance, then what they turn into. */
  sum: Row; lines: Row[]; note?: string;
  /** The plain value of the answer, for showing off a needlessly complicated way to write it. */
  value: number | null;
  /** For performances that aren't sums: a line under the finish, and the look to wear on stage. */
  caption?: string; theme?: Theme;
};
export const stageStore = createStore<{ act: Act | null }>({ act: null });
let after: (() => void) | undefined, count = 0;

export const nextNumber = () => drawNumber(take('show'), dealStore.get().salt);
export function perform(act: Omit<Act, 'key' | 'label'> & { label?: string }, then?: () => void) {
  endAct();
  after = then;
  stageStore.set({ act: { ...act, label: act.label ?? act.number.toLocaleString('en-US'), key: ++count } });
}
/** The curtain falls, whether it finished or someone skipped ahead. */
export function endAct() {
  if (!stageStore.get().act) return;
  stageStore.set({ act: null });
  const then = after;
  after = undefined;
  then?.();
}
/** The display on the calculator, which the stage grows out of and folds back into. */
export const home: { node: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => void } | null } = { node: null };
