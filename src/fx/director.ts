/**
 * Decides what happens on each press. Every list is dealt like a shuffled deck, so you see all of
 * it before anything repeats, you never see the same thing twice running, and you can't guess what's next.
 */
import type { Chaos } from '../state/look';
import { BOARD, moveNames } from './moves';
import { BURSTS } from './bursts';

export type Roll = { move: string; burst: string | null; second: string | null; board: string | null; cameo: boolean; seed: number };
type Rnd = () => number;

export function deck<T>(cards: readonly T[], rnd: Rnd = Math.random): () => T {
  let pile: T[] = [], last: T | undefined;
  return () => {
    if (!pile.length) {
      pile = [...cards];
      for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]]; }
      // pile is dealt from the end: keep the last card from coming straight back
      if (pile.length > 1 && pile[pile.length - 1] === last) pile.unshift(pile.pop()!);
    }
    last = pile.pop()!;
    return last;
  };
}

const ODDS: Record<Chaos, { burst: number; second: number; board: number; cameo: number }> = {
  calm: { burst: 0, second: 0, board: 0, cameo: 0 },
  wild: { burst: 0.72, second: 0, board: 0.14, cameo: 0.03 },
  unhinged: { burst: 1, second: 0.45, board: 0.42, cameo: 0.09 },
};

export function createDirector(rnd: Rnd = Math.random) {
  const move = deck(moveNames.wild, rnd), burst = deck(Object.keys(BURSTS), rnd), board = deck(Object.keys(BOARD), rnd);
  let sinceBoard = 0, sinceCameo = 0;
  return (chaos: Chaos): Roll => {
    const o = ODDS[chaos], seed = Math.floor(rnd() * 1e9);
    if (chaos === 'calm') return { move: 'press', burst: null, second: null, board: null, cameo: false, seed };
    sinceBoard++; sinceCameo++;
    const useBoard = rnd() < o.board && sinceBoard > 2, cameo = rnd() < o.cameo && sinceCameo > 12;
    if (useBoard) sinceBoard = 0;
    if (cameo) sinceCameo = 0;
    return { move: move(), burst: rnd() < o.burst ? burst() : null, second: rnd() < o.second ? burst() : null, board: useBoard ? board() : null, cameo, seed };
  };
}
export const direct = createDirector();
