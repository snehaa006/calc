/** Chooses the act that plays before an answer. */
import type { Value } from '../engine/calc';
import type { Shown } from '../math/present';
import { toText } from '../math/cells';
import { deck } from './director';

export const SHOWS = ['overthink', 'working', 'reels', 'storm', 'board', 'rain'] as const;
export type ShowKind = (typeof SHOWS)[number];

const next = deck(SHOWS);
export const canReel = (s: Shown) => s.lines.length === 1 && s.lines[0].length <= 15 && /^[\d.,−]+$/.test(toText(s.lines[0])) && /\d/.test(toText(s.lines[0]));

export function pickShow(shown: Shown, v: Value, steps: number, draw: () => ShowKind = next): ShowKind {
  for (let i = 0; i < 12; i++) {
    const k = draw();
    if (k === 'overthink' && !(v.k === 'real' && isFinite(v.v))) continue;
    if (k === 'working' && steps < 3) continue;
    if (k === 'reels' && !canReel(shown)) continue;
    return k;
  }
  return 'storm';
}

export const CAPTIONS = ['Asking Euler', 'Carrying the 1', 'Blaming the minus sign', 'Counting on fingers', 'Bribing π', 'Dividing by vibes', 'Checking the back of the book', 'Waking up Ramanujan', 'Losing a bracket', 'Finding the bracket', 'Pretending this is hard', 'Showing full working', 'Assuming x is friendly', 'Consulting the log table', 'Rounding dramatically', 'Integrating feelings'];
