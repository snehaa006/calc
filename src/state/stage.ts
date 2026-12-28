/** What is being performed right now. One stage, shared by sums and by names. */
import { createStore } from './store';
import { Num, SHORTEST, drawNumber, poolOf, written } from '../fx/performance';
import { dealStore } from './deal';
import type { Row } from '../math/cells';
import type { Theme } from '../look/theme';

export type Act = {
  key: number;
  /** The number directing it, and how that number is written on stage. */
  number: Num; label: string;
  /** Pieces that dance, then what they turn into. */
  sum: Row; lines: Row[]; note?: string;
  /** The plain value of the answer, for showing off a needlessly complicated way to write it. */
  value: number | null;
  /** For performances that aren't sums: a line under the finish, and the look to wear on stage. */
  caption?: string; theme?: Theme;
};
export const stageStore = createStore<{ act: Act | null }>({ act: null });
let after: (() => void) | undefined, count = 0;

/** A fresh show number. Its length is a run of coin flips, so it can be any length at all. */
export function nextNumber(rnd: () => number = Math.random): string {
  const { salt, seen, pools } = dealStore.get(), used = (d: number) => pools[d] ?? (d === SHORTEST ? seen.show ?? 0 : 0);
  let digits = SHORTEST;
  while (rnd() < 0.76) digits++;
  while (BigInt(used(digits)) >= poolOf(digits)) digits++;
  const k = used(digits);
  dealStore.set({ seen: { ...seen, show: (seen.show ?? 0) + 1 }, pools: { ...pools, [digits]: k + 1 } });
  return drawNumber(k, salt, digits);
}
export function perform(act: Omit<Act, 'key' | 'label'> & { label?: string }, then?: () => void) {
  endAct();
  after = then;
  stageStore.set({ act: { ...act, label: act.label ?? written(act.number), key: ++count } });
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
