/**
 * Decides what happens on each press. Animations are dealt from decks thousands of cards deep, and
 * the place in each deck is saved, so nothing comes back until everything else has had its turn.
 */
import type { Chaos } from '../state/look';
import { BOARDS_MADE, BURSTS_MADE, MOVES_MADE, dealer } from './forge';
import { BURSTS } from './bursts';

export type Roll = { move: number | null; burst: string | null; second: string | null; board: number | null; cameo: boolean; seed: number };
export type Kind = 'move' | 'burst' | 'board' | 'swarm' | 'curtain';
export type Places = Record<Kind, number>;
type Rnd = () => number;

/** A small shuffled deck: all of it before any repeats, never the same card twice running. */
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

/** `take` hands out the next place in a deck, counting from 0, and remembers it. */
export function createDirector(salt: number, take: (k: Kind) => number, rnd: Rnd = Math.random) {
  const move = dealer(MOVES_MADE, salt), burst = dealer(BURSTS_MADE, salt + 1), board = dealer(BOARDS_MADE, salt + 2), special = deck(Object.keys(BURSTS), rnd);
  let sinceBoard = 0, sinceCameo = 0;
  // One burst in sixteen brings a hand-made special along, so each of those turns up once in a few hundred.
  const fly = () => `${rnd() < 1 / 16 ? special() : ''}#${burst(take('burst'))}`;
  return (chaos: Chaos): Roll => {
    const o = ODDS[chaos], seed = Math.floor(rnd() * 1e9);
    if (chaos === 'calm') return { move: null, burst: null, second: null, board: null, cameo: false, seed };
    sinceBoard++; sinceCameo++;
    const useBoard = rnd() < o.board && sinceBoard > 2, cameo = rnd() < o.cameo && sinceCameo > 12;
    if (useBoard) sinceBoard = 0;
    if (cameo) sinceCameo = 0;
    return { move: useBoard ? null : move(take('move')), burst: rnd() < o.burst ? fly() : null, second: rnd() < o.second ? fly() : null, board: useBoard ? board(take('board')) : null, cameo, seed };
  };
}
