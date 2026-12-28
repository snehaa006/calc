/** Remembers how far through each deck of animations this person is, even after the app is closed. */
import { createStore } from './store';
import { Kind, Places, Roll, createDirector } from '../fx/director';
import type { Chaos } from './look';

export const dealStore = createStore<{ salt: number; seen: Places; /** How many show numbers of each length have been drawn. */ pools: Record<number, number> }>(
  { salt: Math.floor(Math.random() * 1e9), seen: { move: 0, burst: 0, board: 0, show: 0, curtain: 0 }, pools: {} },
  { key: 'deal', pick: (s) => s },
);
export function take(k: Kind): number {
  const { seen } = dealStore.get(), n = seen[k] ?? 0;
  dealStore.set({ seen: { ...seen, [k]: n + 1 } });
  return n;
}
let dealt: { salt: number; roll: (c: Chaos) => Roll } | null = null;
/** What the next press does. Built on first use, once the saved order is back from storage. */
export function direct(chaos: Chaos): Roll {
  const { salt } = dealStore.get();
  if (dealt?.salt !== salt) dealt = { salt, roll: createDirector(salt, take) };
  return dealt.roll(chaos);
}
