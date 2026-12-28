import { createStore } from './store';
import type { Model } from '../engine/stats';

export type SolveMode = 'equation' | 'system' | 'calculus';
export type CalculusOp = 'derivative' | 'integral' | 'area' | 'limit' | 'series';
export type StatsMode = 'list' | 'pairs' | 'chance';
type State = {
  solve: SolveMode; unknown: string; system: number; calculus: CalculusOp; side: 'both' | 'left' | 'right';
  sizes: { A: [number, number]; B: [number, number] };
  stats: StatsMode; model: Model; chance: 'normal' | 'binomial' | 'poisson';
  /** The conversion on screen, or null for the choice of all of them. */
  converting: string | null;
  units: Record<string, [string, string]>; base: 2 | 8 | 10 | 16;
};
export const toolStore = createStore<State>(
  { solve: 'equation', unknown: 'x', system: 2, calculus: 'derivative', side: 'both', sizes: { A: [2, 2], B: [2, 2] }, stats: 'list', model: 'linear', chance: 'normal', converting: null, units: {}, base: 10 },
  { key: 'tools', pick: (s) => s },
);
