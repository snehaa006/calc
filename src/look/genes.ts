/** Recipes to looks: paint mixing, naming, growing a personal look, and reading old codes. */
import { FACES, FaceId } from './fonts';
import { FINISHES, FRAMES, HANDMADE, HEADS, LOOKS, PACKS, PATTERNS, Pack, Palette, Pattern, SHAPES, Theme, build, chalkKeys } from './theme';
import { CARRIES, GENERATED, LAYERS, Recipe, SLOTS, TRAITS, Trait, cross, decode, encode, fromCode, paintOf, paintParts, toCode, wordCodes } from './recipe';
import type { Layer } from './recipe';
import { hueOf, tone as wash } from './color';

const P = (name: string, body: string, lcd: string, num: string, fn: string, op: string, wipe: string, go: string, accent: string): Palette & { name: string } => ({ name, body, lcd, num, fn, op, wipe, go, accent });
export const PALETTES = [
  P('Mango', '#FF9F1C', '#FFF1D0', '#FFFFFF', '#FFD08A', '#2EC4B6', '#C8102E', '#0B2A3C', '#B3261E'), P('Monsoon', '#2F4858', '#CFE6EA', '#E8F1F2', '#5C7F91', '#F6AE2D', '#D9480F', '#86BBD8', '#A8400C'),
  P('Bubblegum', '#FF8FAB', '#FFF0F5', '#FFFFFF', '#FFC2D1', '#7BDFF2', '#C9184A', '#5A189A', '#A4133C'), P('Midnight', '#14213D', '#C9D6EA', '#E5E5E5', '#3A4A6B', '#FCA311', '#C1121F', '#FFFFFF', '#9A1B1B'),
  P('Matcha', '#7A9E5F', '#EDF5E1', '#FBFFF4', '#C4DAA9', '#3B5D2A', '#B5452F', '#1F2F16', '#8F3420'), P('Grape soda', '#5B2A86', '#E9D8FD', '#F5EEFF', '#8A5BB8', '#F9C80E', '#E0471B', '#43BCCD', '#8A1C7C'),
  P('Tomato', '#E4572E', '#FFE9DC', '#FFFFFF', '#F9B8A2', '#17BEBB', '#2E282A', '#FFC914', '#A62B0C'), P('Ocean', '#0077B6', '#DFF6FF', '#FFFFFF', '#7CC4E8', '#FFD166', '#C9184A', '#023047', '#B0123B'),
  P('Lime pop', '#B5E01F', '#F6FFDB', '#FFFFFF', '#DDF28A', '#3A3A3A', '#D90B45', '#1B1B1B', '#A3003B'), P('Cocoa', '#5C3D2E', '#F2E3D0', '#FFF8EF', '#8C6450', '#E0A458', '#A22C3B', '#2F5D50', '#8A2331'),
  P('Coral reef', '#FF6F61', '#E4FBF7', '#FFFFFF', '#FFC4BB', '#00B2A9', '#7A1E3A', '#00596B', '#A3263F'), P('Frost', '#DCE9F5', '#FFFFFF', '#FFFFFF', '#BCD0E6', '#8FA9F7', '#D6284A', '#22314F', '#B81D3D'),
  P('Marigold', '#F2B705', '#FFF9DB', '#FFFFFF', '#FFE08A', '#8C1C4B', '#C2183A', '#3D0F2B', '#9C1137'), P('Ink', '#202124', '#E7E6E1', '#F4F4F2', '#4A4B50', '#FF6B9D', '#C42B22', '#57E2A0', '#A31F4B'),
];
export const FACE_IDS: FaceId[] = ['rubik', 'fredoka', 'gochi', 'bangers', 'pixel', 'chakra', 'chalk', 'righteous', 'bungee', 'audiowide', 'marker', 'mono', 'comfortaa', 'titan'];
void FACES;

/** Where the three accents sit on the colour wheel, relative to the body. */
const SCHEMES = [[180, 30, 200], [150, 210, 180], [120, 240, 120], [90, 180, 270], [30, 330, 60], [30, 180, 200], [0, 170, 0], [75, 285, 165]];
export const MOODS = ['Pop', 'Deep', 'Pastel', 'Night', 'Paper', 'Neon', 'Earth', 'Duo'];
const HUES = ['Rose', 'Coral', 'Rust', 'Amber', 'Gold', 'Olive', 'Lime', 'Leaf', 'Jade', 'Teal', 'Lagoon', 'Sky', 'Azure', 'Cobalt', 'Indigo', 'Violet', 'Orchid', 'Magenta'];

/** Mix a palette. Lightness is fixed by the mood, so contrast never depends on luck with the hue. */
export function paint(p: number, trim: number, tune = 0): Palette {
  if (p >= GENERATED) {
    const k = p - GENERATED, base = k < HANDMADE.length ? HANDMADE[k].colors : PALETTES[k - HANDMADE.length];
    if (!trim) return base;
    const h = trim * 30, dark = !!base.paper;
    return { ...base, op: wash(0.78, 0.15, h), go: wash(dark ? 0.85 : 0.36, 0.13, h + 60), wipe: wash(0.53, 0.19, h + 190), accent: wash(dark ? 0.85 : 0.45, 0.16, h + 190) };
  }
  // Fine tuning sits between the steps: a few degrees of hue, a little more or less colour.
  const { hue, scheme, mood } = paintParts(p), fine = tune % 40, rich = Math.floor(tune / 40), h = hue * 10 + (fine ? (fine - 20) / 4 : 0), tone = (l: number, k: number, at: number) => wash(l, rich ? k * (0.8 + rich / 60) : k, at), [a, b, c] = SCHEMES[scheme].map((x) => h + x + trim * 30);
  switch (mood) {
    case 0: return { body: tone(0.72, 0.17, h), lcd: tone(0.965, 0.03, h), num: '#FFFFFF', fn: tone(0.87, 0.08, h), op: tone(0.78, 0.15, a), wipe: tone(0.54, 0.2, b), go: tone(0.29, 0.07, c), accent: tone(0.45, 0.17, b) };
    case 1: return { body: tone(0.36, 0.12, h), lcd: tone(0.93, 0.045, h), num: tone(0.95, 0.02, h), fn: tone(0.5, 0.11, h), op: tone(0.82, 0.16, a), wipe: tone(0.54, 0.2, b), go: tone(0.86, 0.14, c), accent: tone(0.43, 0.16, b) };
    case 2: return { body: tone(0.88, 0.065, h), lcd: tone(0.985, 0.014, h), num: '#FFFFFF', fn: tone(0.8, 0.075, h), op: tone(0.83, 0.09, a), wipe: tone(0.6, 0.15, b), go: tone(0.36, 0.09, c), accent: tone(0.46, 0.14, b) };
    case 3: return { body: tone(0.23, 0.045, h), lcd: tone(0.16, 0.045, h), num: tone(0.41, 0.055, h), fn: tone(0.335, 0.045, h), op: tone(0.75, 0.17, a), wipe: tone(0.54, 0.2, b), go: tone(0.87, 0.17, c), accent: tone(0.84, 0.16, a), lcdInk: tone(0.91, 0.12, a), paper: tone(0.18, 0.03, h), panel: tone(0.27, 0.035, h), outline: tone(0.1, 0.02, h) };
    case 4: return { body: tone(0.95, 0.018, h), lcd: tone(0.9, 0.045, h), num: '#FFFFFF', fn: tone(0.87, 0.03, h), op: tone(0.75, 0.13, a), wipe: tone(0.54, 0.19, b), go: tone(0.27, 0.05, h), accent: tone(0.46, 0.17, b) };
    case 5: return { body: tone(0.17, 0.03, h), lcd: tone(0.11, 0.03, h), num: tone(0.35, 0.06, h), fn: tone(0.285, 0.05, h), op: tone(0.86, 0.22, a), wipe: tone(0.62, 0.25, b), go: tone(0.89, 0.22, c), accent: tone(0.86, 0.22, c), lcdInk: tone(0.9, 0.2, c), paper: tone(0.13, 0.02, h), panel: tone(0.23, 0.035, h), outline: tone(0.72, 0.2, a) };
    case 6: return { body: tone(0.52, 0.075, h), lcd: tone(0.93, 0.035, h + 20), num: tone(0.95, 0.025, h + 20), fn: tone(0.72, 0.06, h), op: tone(0.76, 0.12, a), wipe: tone(0.5, 0.14, b), go: tone(0.3, 0.05, h), accent: tone(0.43, 0.13, b) };
    default: return { body: tone(0.66, 0.2, h), lcd: tone(0.93, 0.06, a), num: tone(0.88, 0.09, a), fn: tone(0.82, 0.1, h), op: tone(0.97, 0.02, h), wipe: tone(0.25, 0.03, h), go: tone(0.42, 0.14, a), accent: tone(0.4, 0.15, a) };
  }
}

/** The overlay every recipe may carry, then whatever layers its number was long enough to hold. */
const layersOf = (r: Recipe): Layer[] => [...(r.veil < 7 ? [] : [{ kind: r.veil - 7, seed: r.veilSeed, tint: r.veilSeed % 4 }]), ...r.layers];

/** Put a recipe on. */
export function dress(r: Recipe, name: string, digits = encode(r).toString()): Theme {
  const chalky = r.paint === GENERATED + 5, shape = SHAPES[r.shape];
  // Chalk colours only work with chalk's hollow keys; anything else needs keys you can see.
  const colors = chalky && (shape !== 'chalk' || r.trim) ? { ...paint(r.paint, r.trim, r.tune), num: '#3A4449', fn: '#30393D', ...(r.trim ? {} : { op: '#FFD86B', wipe: '#C2414E' }) } : paint(r.paint, r.trim, r.tune);
  const t = build(`${toCode(r)}:${digits.slice(0, 12)}`, name, colors, {
    shape, pattern: PATTERNS[r.pattern], pack: PACKS[r.pack], buddy: HEADS[r.head], frame: FRAMES[r.frame], face: FACE_IDS[r.face], cut: r.cut, finish: FINISHES[r.finish], weave: r.weave, layers: layersOf(r), mould: r.mould, rhythm: r.motion, digits: digits.padEnd(8, digits),
    mask: { eyes: r.eyes, mouth: r.mouth, top: r.top, extra: r.extra, numeral: r.numeral === 1 },
  });
  return chalky && shape === 'chalk' && !r.trim ? chalkKeys(t) : t;
}
export const wear = (n: bigint): Theme => dress(decode(n), `No. ${short(n)}`, n.toString());
export const short = (n: bigint | string) => { const s = String(n); return s.length > 13 ? `${s.slice(0, 5)}…${s.slice(-4)}` : s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

/** The recipe behind a hand-made look. */
export const HAND_RECIPES: Record<string, Recipe> = Object.fromEntries(HANDMADE.map(({ id, outfit: o }, i) => [id, { paint: GENERATED + i, trim: 0, tune: 0, shape: SHAPES.indexOf(o.shape), cut: 0, finish: 0, pattern: PATTERNS.indexOf(o.pattern), weave: 0, veil: 0, veilSeed: 0, mould: 0, layers: [], pack: PACKS.indexOf(o.pack), face: FACE_IDS.indexOf(o.face), frame: FRAMES.indexOf(o.frame), motion: 0, head: HEADS.indexOf(o.buddy), eyes: 0, mouth: 0, top: 0, extra: 0, numeral: o.mask?.numeral ? 1 : 0 }]));

const KEY_WORDS: Record<(typeof SHAPES)[number], string> = { cap: 'classic', pill: 'pill', comic: 'comic', sketch: 'hand-drawn', pixel: 'pixel', leaf: 'leaf', bubble: 'bubble', ticket: 'ticket', plate: 'metal', chalk: 'chalk', hex: 'six-sided', gem: 'cut-corner', slant: 'slanted', arch: 'arched', blob: 'wobbly', wave: 'wavy', morph: 'cookie-cutter' };
const WALL_WORDS: Record<Pattern, string> = { none: 'plain walls', halftone: 'dotty walls', waves: 'waves', stars: 'stars', gingham: 'gingham', web: 'cobwebs', scribbles: 'scribbles', hearts: 'hearts', formulas: 'formulas', panels: 'metal panels', clouds: 'pixel clouds', digits: 'its own digits on the wall', zigzag: 'zigzags', triangles: 'triangles', bubbles: 'bubbles', grid: 'graph paper', plaid: 'plaid', rain: 'rain', contour: 'map contours', confetti: 'confetti', bricks: 'bricks', sunburst: 'a sunburst', spiro: 'spirographs', maze: 'a maze', signs: 'plus and minus signs' };
const SCHEME_WORDS = ['opposite', 'split', 'three-way', 'four-way', 'neighbouring', 'sunset', 'single-colour', 'clashing'];
/** What a recipe holds, in words. */
export function describe(r: Recipe): string {
  const n = layersOf(r).length, p = paintParts(r.paint), hand = r.paint - GENERATED;
  const colours = hand < 0 ? `${MOODS[p.mood]} ${HUES[Math.floor(p.hue / 2)].toLowerCase()} with ${SCHEME_WORDS[p.scheme]} accents` : `${(HANDMADE[hand] ?? PALETTES[hand - HANDMADE.length]).name} colours`;
  const keys = KEY_WORDS[SHAPES[r.shape]];
  return `${colours}. ${keys[0].toUpperCase()}${keys.slice(1)} keys, ${WALL_WORDS[PATTERNS[r.pattern]]}${n ? ` and ${n} more layer${n > 1 ? 's' : ''}` : ''}. ${r.numeral ? 'Its face is made of its own digits.' : ''}`.trim();
}

export const VIBES = [
  { id: 'night', name: 'Night owl', packs: ['stars', 'web', 'weather'], patterns: ['stars', 'rain', 'contour'], moods: [3, 5, 1] },
  { id: 'chai', name: 'Chai first', packs: ['garden', 'sweets', 'fruit'], patterns: ['waves', 'plaid', 'gingham'], moods: [6, 4, 2] },
  { id: 'topper', name: 'Class topper', packs: ['maths', 'chalk', 'numbers'], patterns: ['formulas', 'grid', 'digits'], moods: [4, 1, 6] },
  { id: 'gamer', name: 'Gamer', packs: ['pixel', 'robot', 'numbers'], patterns: ['bricks', 'panels', 'triangles'], moods: [5, 3, 0] },
  { id: 'main', name: 'Main character', packs: ['kitty', 'music', 'party'], patterns: ['hearts', 'sunburst', 'confetti'], moods: [0, 7, 2] },
  { id: 'chaos', name: 'Pure chaos', packs: ['web', 'sweets', 'sketch', 'party', 'ocean'], patterns: ['scribbles', 'zigzag', 'confetti', 'bubbles'], moods: [7, 0, 5] },
] as const satisfies readonly { id: string; name: string; packs: Pack[]; patterns: Pattern[]; moods: number[] }[];
export type Vibe = (typeof VIBES)[number]['id'];

/** Small seeded random stream, so the same person always grows the same look. */
export function stream(seed: string | number): () => number {
  let h = 2166136261;
  for (const c of String(seed)) { h ^= c.codePointAt(0)!; h = Math.imul(h, 16777619); }
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Traits that are passed down a chain. Never the colours: everyone gets their own. */
const HEIRLOOMS: Trait[] = ['key shape', 'lettering', 'head', 'wallpaper', 'effects', 'display'];

/** A name becomes its character codes, the codes become a number, and the number becomes a look. */
export function grow(name: string, vibe: Vibe | null, turn = 0, parent?: Recipe): { recipe: Recipe; kept: Trait[] } {
  const { number } = wordCodes(name.toLowerCase()), r = stream(`${name.trim().toLowerCase()}|${vibe ?? ''}|${turn}`), pick = (n: number) => Math.floor(r() * n);
  const recipe = decode((number ?? BigInt(0)) + BigInt(turn));
  const v = VIBES.find((x) => x.id === vibe);
  if (v) {
    recipe.pack = PACKS.indexOf(v.packs[pick(v.packs.length)]); recipe.pattern = PATTERNS.indexOf(v.patterns[pick(v.patterns.length)]);
    if (recipe.paint < GENERATED) recipe.paint = (recipe.paint % 288) + 288 * v.moods[pick(v.moods.length)];
  }
  const kept: Trait[] = [];
  if (parent) {
    const pool = [...HEIRLOOMS];
    while (kept.length < 2) { const k = pool.splice(pick(pool.length), 1)[0]; for (const s of TRAITS[k]) recipe[s] = parent[s]; kept.push(k); }
    if (recipe.paint === parent.paint) recipe.paint = (recipe.paint + 7) % SLOTS.paint;
  }
  return { recipe, kept };
}

/** Codes from before looks were numbers: six characters, one per trait. */
function fromOld(code: string): Recipe | null {
  if (!/^[0-9a-e]{6}$/.test(code)) return null;
  const [pal, shape, pattern, pack, face, buddy] = [...code].map((c) => parseInt(c, 36));
  if (pal > 13 || shape > 8 || pattern > 8 || pack > 9 || face > 6 || buddy > 6) return null;
  const base = decode(BigInt(parseInt(code, 36)));
  return { ...base, paint: GENERATED + HANDMADE.length + pal, trim: 0, tune: 0, shape, cut: 0, finish: 0, pattern: pattern + 1, weave: 0, veil: 0, layers: [], pack, face, frame: ({ 2: 1, 3: 3, 4: 5, 8: 2 } as Record<number, number>)[shape] ?? 0, motion: 0, head: ['calc', 'spider', 'robot', 'cat', 'sketch', 'slime', 'chalk'].map((h) => HEADS.indexOf(h as (typeof HEADS)[number]))[buddy], top: 0, extra: 0, numeral: 0 };
}
/** Any code this app has ever handed out. */
export const readCode = (code: string): Recipe | null => fromCode(code) ?? fromOld(code);

/** Mix two looks. The same pair can be mixed again and again for different children. */
const lightOf = (p: Recipe) => { const c = paint(p.paint, 0).body; return [1, 3, 5].reduce((s, i, k) => s + (parseInt(c.slice(i, i + 2), 16) / 255) * [0.3, 0.55, 0.15][k], 0); };
export function mixLooks(a: Recipe, b: Recipe, turn: number) {
  const r = stream(`${toCode(a)}×${toCode(b)}#${turn}`), { child, from } = cross(a, b, r), roll = (n: number) => Math.floor(r() * n);
  // Children aren't only their parents: the fine detail, sometimes the accents, and maybe a layer are their own.
  child.weave = roll(SLOTS.weave); child.cut = roll(SLOTS.cut); child.mould = roll(SLOTS.mould);
  if (a.paint !== b.paint && from.colours !== 'both' && r() < 0.55) {
    // Hand-mixed colours can't be averaged, so make a new paint whose hue lies between the two.
    const [x, y] = [a, b].map((p) => hueOf(paint(p.paint, 0).body)), gap = ((y - x + 540) % 360) - 180, L = (lightOf(a) + lightOf(b)) / 2, moods = L < 0.38 ? [1, 3, 5] : L > 0.85 ? [2, 4] : [0, 6, 7, 1];
    child.paint = paintOf(Math.round((x + gap * (0.35 + r() * 0.3)) / 10), roll(8), moods[roll(moods.length)]); child.tune = roll(SLOTS.tune); from.colours = 'both';
  }
  if (r() < 0.5) { child.trim = roll(SLOTS.trim); from.accents = 'new'; }
  if (r() < 0.6) child.layers = [...child.layers, { kind: roll(LAYERS.kinds), seed: roll(LAYERS.seeds), tint: roll(LAYERS.tints) }].slice(-CARRIES);
  return { child, from };
}
export { LOOKS };
