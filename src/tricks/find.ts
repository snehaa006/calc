/** Finds tricks by what people call them, by subject, or by the very sum they want to do. */
import { TRICKS, problem, trickById } from './library';
import { GROUPS, Group } from './types';
import { Tip, suggest } from './suggest';

/** Words people use for each subject, whether or not they appear on screen. */
const SUBJECT: Record<Group, string> = {
  multiply: 'multiply multiplying multiplication multiplications times product table tables × x', squares: 'square squares squared root roots cube cubes power √ ² ³ sqrt', add: 'add adding addition plus sum total subtract subtracting subtraction minus difference take away + −',
  divide: 'divide dividing division divided by ÷ / divisible divisibility remainder check checking factor factors', percent: 'percent percentage percentages % discount interest profit loss gst tip money sale', jee: 'jee iit neet exam physics maths competitive',
  magic: 'magic date dates day days calendar birthday party friends fun', machines: 'old history ancient machine machines tool tools',
};
const ALSO: Record<string, string> = {
  sticks: 'japanese japan lines stick visual draw', cross: 'vedic urdhva japanese any numbers', near: 'vedic nikhilam base hundred', trachtenberg: 'war german', lattice: 'gelosia grid box', peasant: 'egyptian russian ancient', nine: 'fingers hands 9', fists: 'fingers hands 6 7 8 9', eleven: '11 eleven', five: '5 25 125 five', nines: '99 999 nines', teens: '13 14 15 16 17 18 19', middle: 'difference of squares', pair10: 'vedic ekadhikena',
  sq5: 'vedic 25 35 45 55 65 75 85 95', cbrt: 'cube root ∛', sqrt: 'square root √', sqrtapprox: 'square root √ estimate approximate decimal', fifth: 'fifth root', gauss: 'series sequence 1 to 100 sum', from1000: 'change money', divides: 'divisibility rules test prime', castout: 'check nines mistake', pswap: 'swap', successive: 'discount up down', rule72: 'interest double investment savings compound', pbuild: 'tip',
  unit: 'last digit units digit power cyclicity', lasttwo: 'last two digits power', smallx: 'binomial approximation estimate small', logs: 'log logarithm antilog', trig: 'sin cos tan trigonometry angle fingers hands', zeros: 'factorial trailing zeros', hcf: 'gcd highest common factor greatest euclid lcm', doomsday: 'weekday birthday calendar', kaprekar: '6174', m1089: '1089 prediction', cyclic: '142857 sevenths', miles: 'km kilometres convert distance fibonacci', bones: 'napier rods', genaille: 'rods', slide: 'ruler logarithm', rods: 'chinese china sticks', count: 'fingers hands korean chisanbop',
};
/** Things on the Tricks tab that aren't tricks. */
export const PLACES = [
  { id: 'abacus', name: 'Abacus', about: 'Learn it from the first bead', sign: 'beads', words: 'abacus soroban suanpan beads japanese chinese flash anzan lessons learn' },
  { id: 'sprint', name: '60-second sprint', about: 'No calculator. Go.', sign: 'timer', words: 'sprint race timer practice practise quiz test game speed 60 second' },
  { id: 'heart', name: 'Know by heart', about: 'Squares, logs, fractions', sign: 'heart', words: 'memorise memorize remember tables squares cubes logs fractions values constants by heart' },
] as const;

const plain = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}%√²³×÷+−∛]+/gu, ' ').trim();
const close = (a: string, b: string): boolean => {
  // One slip of the finger is fine in a longer word: a wrong, missing, extra or swapped letter.
  if (b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
};
const match = (word: string, text: string): number => { let best = 0; for (const w of text.split(' ')) best = Math.max(best, w === word ? 3 : word.length > 1 && w.startsWith(word) ? 2 : close(w, word) ? 1 : 0); return best; };
const IDLE = new Set(['a', 'an', 'the', 'of', 'to', 'by', 'in', 'on', 'for', 'and', 'how', 'do', 'i', 'trick', 'tricks', 'with', 'my', 'is', 'numbers', 'number']);

export type Found = { sum: string | null; tricks: Tip[]; places: string[] };
/** `null` when there is nothing to look for yet. */
export function find(text: string): Found | null {
  const said = text.trim();
  if (!said) return null;
  // "47x53", "18% of 50" and "√70" are sums: offer the tricks that fit those exact numbers.
  const sum = said.toLowerCase().replace(/\s*%\s*of\s*/g, '%*').replace(/(\d|\))\s*x\s*(?=[\d(])/g, '$1*').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√\s*(\d+)/g, 'sqrt($1)').replace(/∛\s*(\d+)/g, 'cbrt($1)').replace(/,/g, '').replace(/=\s*$/, '');
  if (/\d/.test(sum) && /[-*/+^%(!]/.test(sum)) {
    let tips: Tip[] = [];
    try { tips = suggest(sum, 'deg', 8); } catch { /* not a sum after all */ }
    if (tips.length) return { sum: said.replace(/=\s*$/, '').trim().replace(/\s*[x*×]\s*/g, ' × ').replace(/\s*[/÷]\s*/g, ' ÷ '), tricks: tips, places: [] };
  }
  const words = plain(said).split(' ').filter((w) => w && !IDLE.has(w));
  if (!words.length) return { sum: null, tricks: [], places: [] };
  const score = (fields: [string, number][]) => { let total = 0; for (const w of words) { const s = Math.max(...fields.map(([f, k]) => match(w, f) * k)); if (!s) return 0; total += s; } return total; };
  const tricks = TRICKS.map((k, i) => ({ k, i, s: score([[plain(k.name), 5], [plain(ALSO[k.id] ?? ''), 4], [plain(SUBJECT[k.group]), 3], [plain(GROUPS.find((g) => g.id === k.group)!.name), 3], [plain(k.hook), 1], [plain(k.from), 1]]) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i);
  return { sum: null, tricks: tricks.map(({ k }) => ({ id: k.id, args: k.start })), places: PLACES.filter((p) => score([[plain(p.name), 5], [p.words, 4]]) > 0).map((p) => p.id) };
}

/** The quick wins in each subject. They come first; the rest can wait. */
const EASY = new Set(['eleven', 'five', 'nines', 'pair10', 'nine', 'fists', 'sticks', 'sq5', 'sq50', 'round', 'from1000', 'countup', 'div5', 'divides', 'pswap', 'pbuild', 'trig', 'zeros', 'unit', 'm1089', 'miles', 'count', 'rods']);
export function shelf(group: Group | 'all'): { title: string; ids: string[] }[] {
  if (group === 'all') return GROUPS.map((g) => ({ title: g.name, ids: TRICKS.filter((k) => k.group === g.id).map((k) => k.id) }));
  const ids = TRICKS.filter((k) => k.group === group).map((k) => k.id);
  return [{ title: 'Start with these', ids: ids.filter((x) => EASY.has(x)) }, { title: 'Then try', ids: ids.filter((x) => !EASY.has(x)) }].filter((s) => s.ids.length);
}
export const example = (id: string, args?: number[]) => { const k = trickById(id)!, a = args ?? k.start; return problem(k, a) ? k.ask(k.start) : k.ask(a); };
