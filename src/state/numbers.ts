/** Reading plain numbers out of math fields on the tool screens. */
import { useTexts } from './fields';
import { memoryNow } from './calc';
import { parse } from '../engine/parse';
import { compile } from '../engine/real';

export function readNumber(text: string): number {
  if (!text) return NaN;
  try { return compile(parse(text), { ...memoryNow(), fns: {} })({}); } catch { return NaN; }
}
/** "2, 4, 1/2" -> [2, 4, 0.5]; null when an entry can't be read. */
export function readList(text: string): number[] | null {
  const parts: string[] = [];
  let depth = 0, cur = '';
  for (const c of text) { if (c === '(') depth++; if (c === ')') depth--; if (c === ',' && !depth) { parts.push(cur); cur = ''; } else cur += c; }
  parts.push(cur);
  const xs = parts.filter((p) => p.trim()).map(readNumber);
  return xs.some((x) => !isFinite(x)) ? null : xs;
}
/** Field values with stand-ins for the empty ones. */
export function useNumbers(ids: Record<string, number>): number[] {
  const keys = Object.keys(ids), texts = useTexts(keys);
  return keys.map((k, i) => (texts[i] ? readNumber(texts[i]) : ids[k]));
}
