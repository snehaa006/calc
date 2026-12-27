/** Every look the app can wear. Hand-made ones are below; personal ones are grown in genes.ts. */
import { createContext, useContext } from 'react';
import { contrast, isDark, mix, readable } from './color';
import { FACES, Face, FaceId } from './fonts';

export type KeyLook = { face: string; edge: string; ink: string; alt: string };
export type Shape = 'cap' | 'pill' | 'plate' | 'comic' | 'sketch' | 'chalk' | 'pixel' | 'leaf' | 'bubble' | 'ticket';
export type Pattern = 'none' | 'web' | 'panels' | 'scribbles' | 'hearts' | 'formulas' | 'clouds' | 'halftone' | 'waves' | 'stars' | 'gingham';
export type Pack = 'maths' | 'web' | 'robot' | 'sketch' | 'kitty' | 'chalk' | 'pixel' | 'stars' | 'garden' | 'sweets';
export type Buddy = 'calc' | 'spider' | 'robot' | 'cat' | 'sketch' | 'chalk' | 'slime';
export type Frame = 'plain' | 'comic' | 'bolted' | 'sketch' | 'board' | 'pixel';

export type Theme = {
  id: string; name: string; dark: boolean;
  body: string; bodyInk: string; bodyDim: string;
  panel: string; line: string; ink: string; dim: string; accent: string;
  lcd: string; lcdInk: string; lcdDim: string; lcdLine: string;
  paper: string; grid: string; gridStrong: string; axis: string;
  keys: Record<'num' | 'fn' | 'op' | 'wipe' | 'go' | 'on', KeyLook>;
  plots: string[]; outline: string; pop: string[];
  shape: Shape; pattern: Pattern; pack: Pack; buddy: Buddy; frame: Frame; font: Face;
};

export type Palette = { body: string; lcd: string; num: string; fn: string; op: string; wipe: string; go: string; accent: string; panel?: string; lcdInk?: string; outline?: string; paper?: string };
const PLOTS = ['#D33B2C', '#2562C4', '#C77700', '#7A3FC4', '#1C8A57', '#17231B'];
/** The same order of hues, stepped up for dark graph paper. */
const PLOTS_DARK = ['#F0685A', '#5B95F5', '#C98A1B', '#A57BEA', '#2FA673', '#E8EEF0'];

export function build(id: string, name: string, p: Palette, look: { shape: Shape; pattern: Pattern; pack: Pack; buddy: Buddy; frame: Frame; face: FaceId }): Theme {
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
  };
}

const classic = build('classic', 'Classic', { body: '#EDEFEA', lcd: '#D6E1C9', num: '#FFFFFF', fn: '#DFE4DA', op: '#CBDABB', wipe: '#E2572A', go: '#1F4B36', accent: '#B23A12', lcdInk: '#15211A' }, { shape: 'cap', pattern: 'none', pack: 'maths', buddy: 'calc', frame: 'plain', face: 'rubik' });
classic.keys.wipe = { face: '#C94517', edge: '#8F2E0D', ink: '#FFFFFF', alt: '#FFFFFF' };

export const LOOKS: Theme[] = [
  classic,
  build('web', 'Web Slinger', { body: '#C4161C', lcd: '#FFF8E1', num: '#1D47B0', fn: '#7D0B12', op: '#FFFFFF', wipe: '#15161A', go: '#FFD21F', accent: '#C4161C', lcdInk: '#15161A', outline: '#15161A' }, { shape: 'comic', pattern: 'web', pack: 'web', buddy: 'spider', frame: 'comic', face: 'bangers' }),
  build('robo', 'Robo', { body: '#323B44', lcd: '#07201F', num: '#D8E0E5', fn: '#56636E', op: '#FF9A2B', wipe: '#C62F2F', go: '#2BD9C6', accent: '#54F2E2', lcdInk: '#7DF7EA', outline: '#171C21', paper: '#101A1F', panel: '#1E262D' }, { shape: 'plate', pattern: 'panels', pack: 'robot', buddy: 'robot', frame: 'bolted', face: 'chakra' }),
  build('sketch', 'Sketchbook', { body: '#F0AE3C', lcd: '#A9DCEB', num: '#8FCBE0', fn: '#FFF6E0', op: '#7C8FE0', wipe: '#D9503F', go: '#2B3A8C', accent: '#B5331F', lcdInk: '#14161C', outline: '#14161C' }, { shape: 'sketch', pattern: 'scribbles', pack: 'sketch', buddy: 'sketch', frame: 'sketch', face: 'gochi' }),
  build('kitty', 'Bow Tie Cat', { body: '#D51F3C', lcd: '#FFE6EE', num: '#FFFFFF', fn: '#F7A9BC', op: '#FFD0DC', wipe: '#FFCB3D', go: '#8E0F2B', accent: '#C2103A', lcdInk: '#5B0B1E', outline: '#8E0F2B' }, { shape: 'pill', pattern: 'hearts', pack: 'kitty', buddy: 'cat', frame: 'plain', face: 'fredoka' }),
  build('chalk', 'Chalkboard', { body: '#23292C', lcd: '#1D3B33', num: '#23292C', fn: '#23292C', op: '#23292C', wipe: '#23292C', go: '#F4F1E6', accent: '#FFD86B', lcdInk: '#F4F1E6', outline: '#8A5A34', paper: '#1D3B33', panel: '#2D3539' }, { shape: 'chalk', pattern: 'formulas', pack: 'chalk', buddy: 'chalk', frame: 'board', face: 'chalk' }),
  build('bit', '8-Bit Quest', { body: '#6CC4FF', lcd: '#172044', num: '#FFC936', fn: '#C65A2E', op: '#2F9E44', wipe: '#D42F2F', go: '#FFFFFF', accent: '#FFC936', lcdInk: '#FFFFFF', outline: '#1B1B2F', paper: '#172044' }, { shape: 'pixel', pattern: 'clouds', pack: 'pixel', buddy: 'slime', frame: 'pixel', face: 'pixel' }),
];
const chalk = LOOKS[5].keys;
chalk.num.ink = '#F4F1E6'; chalk.fn.ink = '#BFE3F2'; chalk.op.ink = '#FFD86B'; chalk.wipe.ink = '#FF9EA8';
(['num', 'fn', 'op', 'wipe'] as const).forEach((k) => { chalk[k].alt = '#FFD86B'; });

export const ThemeContext = createContext<Theme>(classic);
export const useTheme = () => useContext(ThemeContext);

/** Text colour of whatever surface we are standing on: the body, a white panel or the display. */
export const InkContext = createContext<{ ink: string; dim: string } | null>(null);
export function useInk() { const t = useTheme(); return useContext(InkContext) ?? { ink: t.bodyInk, dim: t.bodyDim }; }
