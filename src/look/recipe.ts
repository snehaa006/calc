/**
 * Every whole number is a look, and there is no last one.
 *
 * A look is a recipe: which colours, which key shape, which eyes… Each choice is one digit of a
 * number written in a mixed base, the way hours, minutes and seconds are digits of a time. So a
 * number spells out a recipe and a recipe spells out a number. Whatever is left of a number once
 * the recipe is full becomes extra layers, one after another, for as long as the number goes on.
 * Before reading the digits the number is stirred (reversibly), so 144 and 145 look nothing alike.
 */
export const SLOTS = {
  paint: 2326, trim: 12, tune: 1000, shape: 17, cut: 1000, finish: 6, pattern: 25, weave: 10000, veil: 20, veilSeed: 10000,
  pack: 16, face: 14, frame: 8, motion: 6, head: 17, mould: 1000, eyes: 10, mouth: 10, top: 12, extra: 8, numeral: 2,
} as const;
export type Slot = keyof typeof SLOTS;
/** Something laid over the wallpaper: what it is, the seed that shapes it, and which colour. */
export type Layer = { kind: number; seed: number; tint: number };
export type Recipe = Record<Slot, number> & { layers: Layer[] };
export const ORDER = Object.keys(SLOTS) as Slot[];
export const LAYERS = { kinds: 13, seeds: 10000, tints: 4 };

const big = (x: number | string | bigint) => BigInt(x);
const Z = big(0), ONE = big(1);
/** How many different recipes there are before layers begin. */
export const TOTAL = ORDER.reduce((t, k) => t * big(SLOTS[k]), ONE);
const EACH = big(LAYERS.kinds * LAYERS.seeds * LAYERS.tints);

// Stirring: multiply round the clock, then swap the top and bottom halves. Three rounds; all of it undoes.
const P = ORDER.slice(0, 9).reduce((t, k) => t * big(SLOTS[k]), ONE), Q = TOTAL / P;
const gcd = (a: bigint, b: bigint): bigint => (b === Z ? a : gcd(b, a % b));
const coprime = (x: bigint) => { while (gcd(x, TOTAL) !== ONE) x += ONE; return x; };
const long = TOTAL.toString().length;
const TURNS = ['6180339887498948482045868343656381177203', '4142135623730950488016887242096980785696', '2718281828459045235360287471352662497757'].map((x) => coprime(big(x.slice(0, long)) % TOTAL));
const SHIFT = big('3141592653589793238462643383279502884197'.slice(0, long)) % TOTAL;
const inverse = (a: bigint): bigint => { let [r0, r1, s0, s1] = [TOTAL, a, Z, ONE]; while (r1 !== Z) { const q = r0 / r1; [r0, r1, s0, s1] = [r1, r0 - q * r1, s1, s0 - q * s1]; } return ((s0 % TOTAL) + TOTAL) % TOTAL; };
const BACK = TURNS.map(inverse);

export function decode(n: bigint): Recipe {
  let v = n % TOTAL, rest = n / TOTAL;
  for (const m of TURNS) { v = (v * m + SHIFT) % TOTAL; v = (v % P) * Q + v / P; }
  const out = { layers: [] as Layer[] } as Recipe;
  for (const k of ORDER) { const size = big(SLOTS[k]); out[k] = Number(v % size); v /= size; }
  while (rest > Z) {
    rest -= ONE;
    const d = Number(rest % EACH);
    out.layers.push({ kind: d % LAYERS.kinds, tint: Math.floor(d / LAYERS.kinds) % LAYERS.tints, seed: Math.floor(d / (LAYERS.kinds * LAYERS.tints)) });
    rest /= EACH;
  }
  return out;
}
export function encode(r: Recipe): bigint {
  let v = Z, rest = Z;
  for (const k of [...ORDER].reverse()) v = v * big(SLOTS[k]) + big(r[k]);
  for (const m of [...BACK].reverse()) { v = (v % Q) * P + v / Q; v = (((v - SHIFT + TOTAL) % TOTAL) * m) % TOTAL; }
  for (const l of [...r.layers].reverse()) rest = rest * EACH + big(l.kind + LAYERS.kinds * (l.tint + LAYERS.tints * l.seed)) + ONE;
  return rest * TOTAL + v;
}

/** The whole number hiding in whatever was typed or worked out: 3.14 is 314, −7 is 7. */
export function numberFrom(text: string): bigint | null {
  const d = text.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 400);
  return d ? big(d) : null;
}
/** A word as the numbers a computer keeps it as, and those run together into one. */
export function wordCodes(word: string): { letters: [string, number][]; number: bigint | null } {
  const letters = [...word.trim()].slice(0, 40).map((c): [string, number] => [c, c.codePointAt(0)!]);
  return { letters, number: letters.length ? big(letters.map(([, n]) => n).join('')) : null };
}

/* Short codes for links and storage: the number in base 36 behind an "n". */
export const toCode = (r: Recipe) => 'n' + encode(r).toString(36);
export function fromCode(code: string): Recipe | null {
  if (!/^n[0-9a-z]{1,270}$/.test(code)) return null;
  let v = Z;
  for (const c of code.slice(1)) v = v * big(36) + big(parseInt(c, 36));
  return decode(v);
}

/** What gets handed over together when two looks are mixed. */
export const TRAITS = { colours: ['paint', 'tune'], accents: ['trim'], 'key shape': ['shape', 'cut', 'finish'], wallpaper: ['pattern', 'weave'], overlay: ['veil', 'veilSeed'], effects: ['pack'], lettering: ['face'], display: ['frame'], rhythm: ['motion'], head: ['head', 'mould', 'numeral'], eyes: ['eyes'], mouth: ['mouth'], hat: ['top'], touches: ['extra'] } as const satisfies Record<string, readonly Slot[]>;
export type Trait = keyof typeof TRAITS;
export const TRAIT_LIST = Object.keys(TRAITS) as Trait[];
export type Origin = Record<Trait, 'a' | 'b' | 'both' | 'new'>;

/** Hues in generated paints run in 36 steps; the first 2,304 paints are generated, the rest hand-mixed. */
export const GENERATED = 36 * 8 * 8;
export const paintParts = (p: number) => ({ hue: p % 36, scheme: Math.floor(p / 36) % 8, mood: Math.floor(p / 288) });
export const paintOf = (hue: number, scheme: number, mood: number) => (((hue % 36) + 36) % 36) + 36 * scheme + 288 * mood;

type Rnd = () => number;
const int = (r: Rnd, n: number) => Math.floor(r() * n);
const newLayer = (r: Rnd): Layer => ({ kind: int(r, LAYERS.kinds), seed: int(r, LAYERS.seeds), tint: int(r, LAYERS.tints) });
/** As many layers as a mixed look carries. Older ones die out to make room. */
export const CARRIES = 7;

/** Cross two looks. Every seed splits the traits differently, always close to half and half. */
export function cross(a: Recipe, b: Recipe, r: Rnd): { child: Recipe; from: Origin } {
  const child: Recipe = { ...a }, from = {} as Origin, pile = [...TRAIT_LIST];
  for (let i = pile.length - 1; i > 0; i--) { const j = int(r, i + 1); [pile[i], pile[j]] = [pile[j], pile[i]]; }
  pile.forEach((t, i) => { const side = i % 2 ? 'b' : 'a'; from[t] = side; for (const k of TRAITS[t]) child[k] = (side === 'a' ? a : b)[k]; });
  // Two generated paints can truly blend: meet halfway round the colour wheel.
  if (a.paint < GENERATED && b.paint < GENERATED && a.paint !== b.paint && r() < 0.6) {
    const x = paintParts(a.paint), y = paintParts(b.paint), gap = ((y.hue - x.hue + 54) % 36) - 18;
    child.paint = paintOf(x.hue + Math.round(gap / 2), r() < 0.5 ? x.scheme : y.scheme, r() < 0.5 ? x.mood : y.mood);
    from.colours = 'both';
  }
  child.layers = [...a.layers, ...b.layers].filter(() => r() < 0.6).slice(-CARRIES);
  return { child, from };
}

/**
 * The next generation: a cross of the look being worn and a newcomer, plus mutations and one new
 * layer. The colours always move on, so no two generations running look alike.
 */
export function breed(now: Recipe, other: Recipe, r: Rnd): { child: Recipe; from: Origin } {
  const { child, from } = cross(now, other, r);
  for (const t of TRAIT_LIST) if (r() < 0.14) { for (const k of TRAITS[t]) child[k] = int(r, SLOTS[k]); from[t] = 'new'; }
  const was = paintParts(now.paint), is = paintParts(child.paint), turn = Math.abs(((is.hue - was.hue + 54) % 36) - 18);
  if (child.paint === now.paint || (is.mood === was.mood && turn < 6)) { child.paint = paintOf(was.hue + 8 + int(r, 21), int(r, 8), int(r, 8)); from.colours = 'new'; }
  if (r() < 0.7) child.layers = [...child.layers, newLayer(r)].slice(-CARRIES);
  return { child, from };
}
