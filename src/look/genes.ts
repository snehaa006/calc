/**
 * A look grown for one person. Their name and vibe pick the genes; whoever passed the calculator
 * on hands down two of theirs, so a chain of friends is a chain of related looks.
 */
import { build, Buddy, Frame, Pack, Palette, Pattern, Shape, Theme } from './theme';
import type { FaceId } from './fonts';

export type Genes = { palette: number; shape: number; pattern: number; pack: number; face: number; buddy: number };
export type Trait = keyof Genes;

const P = (name: string, body: string, lcd: string, num: string, fn: string, op: string, wipe: string, go: string, accent: string): Palette & { name: string } => ({ name, body, lcd, num, fn, op, wipe, go, accent });
export const PALETTES = [
  P('Mango', '#FF9F1C', '#FFF1D0', '#FFFFFF', '#FFD08A', '#2EC4B6', '#C8102E', '#0B2A3C', '#B3261E'),
  P('Monsoon', '#2F4858', '#CFE6EA', '#E8F1F2', '#5C7F91', '#F6AE2D', '#D9480F', '#86BBD8', '#A8400C'),
  P('Bubblegum', '#FF8FAB', '#FFF0F5', '#FFFFFF', '#FFC2D1', '#7BDFF2', '#C9184A', '#5A189A', '#A4133C'),
  P('Midnight', '#14213D', '#C9D6EA', '#E5E5E5', '#3A4A6B', '#FCA311', '#C1121F', '#FFFFFF', '#9A1B1B'),
  P('Matcha', '#7A9E5F', '#EDF5E1', '#FBFFF4', '#C4DAA9', '#3B5D2A', '#B5452F', '#1F2F16', '#8F3420'),
  P('Grape soda', '#5B2A86', '#E9D8FD', '#F5EEFF', '#8A5BB8', '#F9C80E', '#E0471B', '#43BCCD', '#8A1C7C'),
  P('Tomato', '#E4572E', '#FFE9DC', '#FFFFFF', '#F9B8A2', '#17BEBB', '#2E282A', '#FFC914', '#A62B0C'),
  P('Ocean', '#0077B6', '#DFF6FF', '#FFFFFF', '#7CC4E8', '#FFD166', '#C9184A', '#023047', '#B0123B'),
  P('Lime pop', '#B5E01F', '#F6FFDB', '#FFFFFF', '#DDF28A', '#3A3A3A', '#D90B45', '#1B1B1B', '#A3003B'),
  P('Cocoa', '#5C3D2E', '#F2E3D0', '#FFF8EF', '#8C6450', '#E0A458', '#A22C3B', '#2F5D50', '#8A2331'),
  P('Coral reef', '#FF6F61', '#E4FBF7', '#FFFFFF', '#FFC4BB', '#00B2A9', '#7A1E3A', '#00596B', '#A3263F'),
  P('Frost', '#DCE9F5', '#FFFFFF', '#FFFFFF', '#BCD0E6', '#8FA9F7', '#D6284A', '#22314F', '#B81D3D'),
  P('Marigold', '#F2B705', '#FFF9DB', '#FFFFFF', '#FFE08A', '#8C1C4B', '#C2183A', '#3D0F2B', '#9C1137'),
  P('Ink', '#202124', '#E7E6E1', '#F4F4F2', '#4A4B50', '#FF6B9D', '#C42B22', '#57E2A0', '#A31F4B'),
];
export const SHAPES: Shape[] = ['cap', 'pill', 'comic', 'sketch', 'pixel', 'leaf', 'bubble', 'ticket', 'plate'];
export const PATTERNS: Pattern[] = ['halftone', 'waves', 'stars', 'gingham', 'web', 'scribbles', 'hearts', 'formulas', 'panels'];
export const PACKS: Pack[] = ['maths', 'web', 'robot', 'sketch', 'kitty', 'pixel', 'stars', 'garden', 'sweets', 'chalk'];
export const FACE_IDS: FaceId[] = ['rubik', 'fredoka', 'gochi', 'bangers', 'pixel', 'chakra', 'chalk'];
export const BUDDIES: Buddy[] = ['calc', 'spider', 'robot', 'cat', 'sketch', 'slime', 'chalk'];
const SIZES: Record<Trait, number> = { palette: PALETTES.length, shape: SHAPES.length, pattern: PATTERNS.length, pack: PACKS.length, face: FACE_IDS.length, buddy: BUDDIES.length };
const TRAITS = Object.keys(SIZES) as Trait[];

export const VIBES = [
  { id: 'night', name: 'Night owl', packs: ['stars', 'web'], patterns: ['stars', 'waves'] },
  { id: 'chai', name: 'Chai first', packs: ['garden', 'sweets'], patterns: ['waves', 'gingham'] },
  { id: 'topper', name: 'Class topper', packs: ['maths', 'chalk'], patterns: ['formulas', 'scribbles'] },
  { id: 'gamer', name: 'Gamer', packs: ['pixel', 'robot'], patterns: ['halftone', 'panels'] },
  { id: 'main', name: 'Main character', packs: ['kitty', 'stars'], patterns: ['hearts', 'halftone'] },
  { id: 'chaos', name: 'Pure chaos', packs: ['web', 'sweets', 'sketch'], patterns: ['scribbles', 'web', 'gingham'] },
] as const satisfies readonly { id: string; name: string; packs: Pack[]; patterns: Pattern[] }[];
export type Vibe = (typeof VIBES)[number]['id'];

/** Small seeded random stream, so the same person always grows the same look. */
export function stream(seed: string | number): () => number {
  let h = 2166136261;
  for (const c of String(seed)) { h ^= c.codePointAt(0)!; h = Math.imul(h, 16777619); }
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function grow(name: string, vibe: Vibe | null, turn = 0, parent?: Genes): { genes: Genes; kept: Trait[] } {
  const r = stream(`${name.trim().toLowerCase()}|${vibe ?? ''}|${turn}`);
  const pick = (n: number) => Math.floor(r() * n);
  const genes = Object.fromEntries(TRAITS.map((k) => [k, pick(SIZES[k])])) as Genes;
  const v = VIBES.find((x) => x.id === vibe);
  if (v) { genes.pack = PACKS.indexOf(v.packs[pick(v.packs.length)]); genes.pattern = PATTERNS.indexOf(v.patterns[pick(v.patterns.length)]); }
  if (!parent) return { genes, kept: [] };
  const kept: Trait[] = [];
  const pool: Trait[] = ['shape', 'face', 'buddy', 'pattern'];
  while (kept.length < 2) { const k = pool.splice(pick(pool.length), 1)[0]; genes[k] = parent[k]; kept.push(k); }
  if (genes.palette === parent.palette) genes.palette = (genes.palette + 1 + pick(PALETTES.length - 1)) % PALETTES.length;
  return { genes, kept };
}

export const encode = (g: Genes) => TRAITS.map((k) => g[k].toString(36)).join('');
export function decode(code: string): Genes | null {
  if (code.length !== TRAITS.length) return null;
  const out = {} as Genes;
  for (let i = 0; i < TRAITS.length; i++) { const v = parseInt(code[i], 36); if (!(v >= 0 && v < SIZES[TRAITS[i]])) return null; out[TRAITS[i]] = v; }
  return out;
}

const FRAME: Record<Shape, Frame> = { cap: 'plain', pill: 'plain', comic: 'comic', sketch: 'sketch', pixel: 'pixel', leaf: 'plain', bubble: 'plain', ticket: 'plain', plate: 'bolted', chalk: 'board' };
export function dress(g: Genes, name: string): Theme {
  const shape = SHAPES[g.shape];
  return build(`mine-${encode(g)}`, name, PALETTES[g.palette], { shape, pattern: PATTERNS[g.pattern], pack: PACKS[g.pack], buddy: BUDDIES[g.buddy], face: FACE_IDS[g.face], frame: FRAME[shape] });
}
export const TRAIT_NAMES: Record<Trait, string> = { palette: 'colours', shape: 'key shape', pattern: 'background', pack: 'effects', face: 'lettering', buddy: 'buddy' };
