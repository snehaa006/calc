/** Every look the app can wear. Hand-made ones are below; personal ones are grown in genes.ts. */
import { createContext, useContext } from 'react';
import { contrast, isDark, mix, readable } from './color';
import { FACES, Face, FaceId } from './fonts';
import type { Layer } from './recipe';

export type KeyLook = { face: string; edge: string; ink: string; alt: string };
export const SHAPES = ['cap', 'pill', 'comic', 'sketch', 'pixel', 'leaf', 'bubble', 'ticket', 'plate', 'chalk', 'hex', 'gem', 'slant', 'arch', 'blob', 'wave', 'morph'] as const;
export type Shape = (typeof SHAPES)[number];
export const FINISHES = ['plain', 'gloss', 'stripe', 'studs', 'ring', 'shade'] as const;
export type Finish = (typeof FINISHES)[number];
export const PATTERNS = ['none', 'halftone', 'waves', 'stars', 'gingham', 'web', 'scribbles', 'hearts', 'formulas', 'panels', 'clouds', 'digits', 'zigzag', 'triangles', 'bubbles', 'grid', 'plaid', 'rain', 'contour', 'confetti', 'bricks', 'sunburst', 'spiro', 'maze', 'signs'] as const;
export type Pattern = (typeof PATTERNS)[number];
export const PACKS = ['maths', 'web', 'robot', 'sketch', 'kitty', 'pixel', 'stars', 'garden', 'sweets', 'chalk', 'numbers', 'ocean', 'music', 'fruit', 'weather', 'party'] as const;
export type Pack = (typeof PACKS)[number];
/** Seven drawn characters, then ten heads whose faces are put together from parts. */
export const HEADS = ['calc', 'spider', 'robot', 'cat', 'sketch', 'slime', 'chalk', 'round', 'square', 'egg', 'bean', 'drop', 'pumpkin', 'bun', 'ghost', 'diamond', 'morph'] as const;
export type Buddy = (typeof HEADS)[number];
/** Which eyes, mouth, hat and touches; `numeral` faces are made of the digits of their own number. */
export type Mask = { eyes: number; mouth: number; top: number; extra: number; numeral: boolean };
export const FRAMES = ['plain', 'comic', 'bolted', 'sketch', 'board', 'pixel', 'double', 'dashed'] as const;
export type Frame = (typeof FRAMES)[number];
/** How the look moves: speed (time multiplier) and how much it bounces. */
export const RHYTHMS = [{ name: 'Easy', time: 1, spring: 1 }, { name: 'Snappy', time: 0.72, spring: 1.25 }, { name: 'Floaty', time: 1.45, spring: 0.7 }, { name: 'Heavy', time: 1.2, spring: 1.7 }, { name: 'Rubbery', time: 1.05, spring: 0.55 }, { name: 'Jumpy', time: 0.85, spring: 0.8 }] as const;

export type Theme = {
  id: string; name: string; dark: boolean;
  body: string; bodyInk: string; bodyDim: string;
  panel: string; line: string; ink: string; dim: string; accent: string;
  lcd: string; lcdInk: string; lcdDim: string; lcdLine: string;
  paper: string; grid: string; gridStrong: string; axis: string;
  keys: Record<'num' | 'fn' | 'op' | 'wipe' | 'go' | 'on', KeyLook>;
  plots: string[]; outline: string; pop: string[];
  shape: Shape; cut: number; finish: Finish; pattern: Pattern; weave: number; layers: Layer[]; pack: Pack; buddy: Buddy; mould: number; mask: Mask; frame: Frame; font: Face; rhythm: number;
  /** The digits of the number this look was decoded from. */
  digits: string;
};

export type Palette = { body: string; lcd: string; num: string; fn: string; op: string; wipe: string; go: string; accent: string; panel?: string; lcdInk?: string; outline?: string; paper?: string };
const PLOTS = ['#D33B2C', '#2562C4', '#C77700', '#7A3FC4', '#1C8A57', '#17231B'];
/** The same order of hues, stepped up for dark graph paper. */
const PLOTS_DARK = ['#F0685A', '#5B95F5', '#C98A1B', '#A57BEA', '#2FA673', '#E8EEF0'];

const BARE: Mask = { eyes: 0, mouth: 0, top: 0, extra: 0, numeral: false };
export type Outfit = { shape: Shape; pattern: Pattern; pack: Pack; buddy: Buddy; frame: Frame; face: FaceId; cut?: number; finish?: Finish; weave?: number; layers?: Layer[]; mould?: number; mask?: Mask; rhythm?: number; digits?: string };
export function build(id: string, name: string, p: Palette, look: Outfit): Theme {
  const ink = '#14181C';
  const cap = (wish: string): KeyLook => {
    // Mid-tones suit neither black nor white lettering, so nudge them until one works.
    let face = wish;
    for (let i = 0; i < 12 && contrast(readable(face), face) < 4.6; i++) face = mix(face, readable(face) === '#FFFFFF' ? '#000000' : '#FFFFFF', 0.06);
    const on = readable(face); return { face, edge: mix(face, '#000000', isDark(face) ? 0.45 : 0.28), ink: on, alt: readable(face, p.accent) }; };
  const lcdInk = readable(p.lcd, p.lcdInk ?? (isDark(p.lcd) ? '#FFFFFF' : mix(p.body, '#0A0E12', 0.8)), 7);
  const panel = p.panel ?? (isDark(p.body) ? mix(p.body, '#FFFFFF', 0.93) : '#FFFFFF');
  const pInk = readable(panel, isDark(panel) ? '#FFFFFF' : ink, 7);
  const paper = p.paper ?? '#FFFFFF', night = isDark(paper);
  const bodyInk = readable(p.body);
  return {
    id, name, dark: isDark(p.body),
    body: p.body, bodyInk, bodyDim: readable(p.body, mix(bodyInk, p.body, 0.25)),
    panel, ink: pInk, dim: readable(panel, mix(pInk, panel, 0.35)), line: mix(panel, pInk, 0.16), accent: readable(p.lcd, p.accent, 3.2),
    lcd: p.lcd, lcdInk, lcdDim: readable(p.lcd, mix(lcdInk, p.lcd, 0.35)), lcdLine: mix(p.lcd, lcdInk, 0.2),
    paper, grid: mix(paper, night ? '#FFFFFF' : '#203040', night ? 0.09 : 0.07), gridStrong: mix(paper, night ? '#FFFFFF' : '#203040', night ? 0.2 : 0.18), axis: mix(paper, night ? '#FFFFFF' : '#203040', 0.65),
    keys: { num: cap(p.num), fn: cap(p.fn), op: cap(p.op), wipe: cap(p.wipe), go: cap(p.go), on: cap(contrast('#14181C', p.body) > 2.5 ? '#14181C' : '#FFFFFF') },
    plots: night ? PLOTS_DARK : PLOTS, outline: p.outline ?? '#14181C', pop: [p.go, p.op, p.wipe, p.accent, p.num].filter((c) => contrast(c, p.body) > 1.35),
    shape: look.shape, pattern: look.pattern, pack: look.pack, buddy: look.buddy, frame: look.frame, font: FACES[look.face],
    cut: look.cut ?? 0, finish: look.finish ?? 'plain', weave: look.weave ?? 0, layers: look.layers ?? [], mould: look.mould ?? 0, mask: look.mask ?? BARE, rhythm: look.rhythm ?? 0, digits: look.digits ?? '0123456789',
  };
}

/** The hand-made looks, as colours plus an outfit, so they can be mixed like any other. */
export const HANDMADE: { id: string; name: string; colors: Palette; outfit: Outfit }[] = [
  { id: 'classic', name: 'Classic', colors: { body: '#EDEFEA', lcd: '#D6E1C9', num: '#FFFFFF', fn: '#DFE4DA', op: '#CBDABB', wipe: '#C94517', go: '#1F4B36', accent: '#B23A12', lcdInk: '#15211A' }, outfit: { shape: 'cap', pattern: 'none', pack: 'maths', buddy: 'calc', frame: 'plain', face: 'rubik' } },
  { id: 'web', name: 'Web Slinger', colors: { body: '#C4161C', lcd: '#FFF8E1', num: '#1D47B0', fn: '#7D0B12', op: '#FFFFFF', wipe: '#15161A', go: '#FFD21F', accent: '#C4161C', lcdInk: '#15161A', outline: '#15161A' }, outfit: { shape: 'comic', pattern: 'web', pack: 'web', buddy: 'spider', frame: 'comic', face: 'bangers' } },
  { id: 'robo', name: 'Robo', colors: { body: '#323B44', lcd: '#07201F', num: '#D8E0E5', fn: '#56636E', op: '#FF9A2B', wipe: '#C62F2F', go: '#2BD9C6', accent: '#54F2E2', lcdInk: '#7DF7EA', outline: '#171C21', paper: '#101A1F', panel: '#1E262D' }, outfit: { shape: 'plate', pattern: 'panels', pack: 'robot', buddy: 'robot', frame: 'bolted', face: 'chakra' } },
  { id: 'sketch', name: 'Sketchbook', colors: { body: '#F0AE3C', lcd: '#A9DCEB', num: '#8FCBE0', fn: '#FFF6E0', op: '#7C8FE0', wipe: '#D9503F', go: '#2B3A8C', accent: '#B5331F', lcdInk: '#14161C', outline: '#14161C' }, outfit: { shape: 'sketch', pattern: 'scribbles', pack: 'sketch', buddy: 'sketch', frame: 'sketch', face: 'gochi' } },
  { id: 'kitty', name: 'Bow Tie Cat', colors: { body: '#D51F3C', lcd: '#FFE6EE', num: '#FFFFFF', fn: '#F7A9BC', op: '#FFD0DC', wipe: '#FFCB3D', go: '#8E0F2B', accent: '#C2103A', lcdInk: '#5B0B1E', outline: '#8E0F2B' }, outfit: { shape: 'pill', pattern: 'hearts', pack: 'kitty', buddy: 'cat', frame: 'plain', face: 'fredoka' } },
  { id: 'chalk', name: 'Chalkboard', colors: { body: '#23292C', lcd: '#1D3B33', num: '#23292C', fn: '#23292C', op: '#23292C', wipe: '#23292C', go: '#F4F1E6', accent: '#FFD86B', lcdInk: '#F4F1E6', outline: '#8A5A34', paper: '#1D3B33', panel: '#2D3539' }, outfit: { shape: 'chalk', pattern: 'formulas', pack: 'chalk', buddy: 'chalk', frame: 'board', face: 'chalk' } },
  { id: 'bit', name: '8-Bit Quest', colors: { body: '#6CC4FF', lcd: '#172044', num: '#FFC936', fn: '#C65A2E', op: '#2F9E44', wipe: '#D42F2F', go: '#FFFFFF', accent: '#FFC936', lcdInk: '#FFFFFF', outline: '#1B1B2F', paper: '#172044' }, outfit: { shape: 'pixel', pattern: 'clouds', pack: 'pixel', buddy: 'slime', frame: 'pixel', face: 'pixel' } },
  { id: 'digits', name: 'Number Face', colors: { body: '#2B2BD6', lcd: '#F1EEFF', num: '#FFFFFF', fn: '#5A5AF0', op: '#FF8FC4', wipe: '#15151F', go: '#D8FF3E', accent: '#C2185B', lcdInk: '#14143C', outline: '#14143C' }, outfit: { shape: 'gem', pattern: 'digits', pack: 'numbers', buddy: 'round', frame: 'double', face: 'mono', mask: { ...BARE, numeral: true }, digits: '8874203619' } },
];
/** Chalk keys are drawn, not filled, so their colours live in the lettering. */
export function chalkKeys(t: Theme): Theme {
  const k = t.keys;
  k.num.ink = '#F4F1E6'; k.fn.ink = '#BFE3F2'; k.op.ink = '#FFD86B'; k.wipe.ink = '#FF9EA8';
  (['num', 'fn', 'op', 'wipe'] as const).forEach((x) => { k[x].alt = '#FFD86B'; });
  return t;
}
export const LOOKS: Theme[] = HANDMADE.map((h) => { const t = build(h.id, h.name, h.colors, h.outfit); return h.id === 'chalk' ? chalkKeys(t) : t; });

export const ThemeContext = createContext<Theme>(LOOKS[0]);
export const useTheme = () => useContext(ThemeContext);

/** Text colour of whatever surface we are standing on: the body, a white panel or the display. */
export const InkContext = createContext<{ ink: string; dim: string } | null>(null);
export function useInk() { const t = useTheme(); return useContext(InkContext) ?? { ink: t.bodyInk, dim: t.bodyDim }; }
