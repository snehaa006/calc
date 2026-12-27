/** Small drawings on a 24×24 grid. They fly out of keys, sit in backgrounds and decorate the display. */
import React, { ReactNode, memo } from 'react';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import type { Pack } from './theme';

type Art = (a: string, b: string, ink: string) => ReactNode;
const ring = (n: number, r1: number, r2: number, turn = 0) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? r2 : r1, t = (Math.PI * i) / n - Math.PI / 2 + turn; return `${(12 + r * Math.cos(t)).toFixed(1)},${(12 + r * Math.sin(t)).toFixed(1)}`; }).join(' ');
/** Pixel art from rows of characters: # main, o second, x ink. */
const bits = (rows: string[], a: string, b: string, ink: string) => {
  const u = 24 / rows.length, by = (ch: string) => rows.map((r, y) => [...r].map((c, x) => (c === ch ? `M${x * u} ${y * u}h${u}v${u}h${-u}z` : '')).join('')).join('');
  return <><Path d={by('#')} fill={a} /><Path d={by('o')} fill={b} /><Path d={by('x')} fill={ink} /></>;
};
const HEART = 'M12 21C5 15.5 2.5 12 2.5 8.2 2.5 5 4.8 3 7.4 3c2 0 3.7 1.2 4.6 3 .9-1.8 2.6-3 4.6-3 2.6 0 4.9 2 4.9 5.2 0 3.8-2.5 7.3-9.5 12.8z';
export const webPath = (cx: number, cy: number, R: number, spokes: number, rings: number, from = 0, sweep = Math.PI * 2) => {
  const at = (r: number, i: number) => { const t = from + (sweep * i) / spokes; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
  let d = '';
  for (let i = 0; i <= spokes; i++) { const [x, y] = at(R, i); d += `M${cx} ${cy}L${x.toFixed(1)} ${y.toFixed(1)}`; }
  for (let k = 1; k <= rings; k++) {
    const r = R * (k / (rings + 0.4)) ** 0.85;
    for (let i = 0; i < spokes; i++) { const [x1, y1] = at(r, i), [x2, y2] = at(r, i + 1), [qx, qy] = at(r * 0.8, i + 0.5); d += `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${qx.toFixed(1)} ${qy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`; }
  }
  return d;
};
const LEGS = 'M9 11L4 7L2 9M9 13L3 13L1 16M9 15L4 19L4 22M15 11L20 7L22 9M15 13L21 13L23 16M15 15L20 19L20 22';

/** The ten digits as single pen strokes, so they can be drawn anywhere without waiting for a font. */
export const DIGITS = ['M12 3C8 3 6 7 6 12s2 9 6 9 6-4 6-9-2-9-6-9z', 'M8 7l5-4v18', 'M6 8c0-3 3-5 6-5s6 2 6 5c0 4-6 7-12 13h12', 'M6.5 5c2-2.5 11-3.5 11 2.500 0 3-3 4.500-6 4.500 3 0 6.500 1 6.500 4.500C18 22 9 22.500 6 19', 'M14.500 21V3L5 15.500h14', 'M17 3H8l-1 8c5-2.500 11-1 11 4.500 0 6-8 7-12 4', 'M16 3C9 6 6 11 6 15.500 6 19 8.500 21 12 21s6-2 6-5.500-2.500-5-6-5-5.500 2-6 4', 'M6 3h12.500L10 21', 'M12 11.500c-3.500 0-5-2-5-4.200C7 4.600 9.200 3 12 3s5 1.600 5 4.300c0 2.200-1.500 4.200-5 4.200zM12 11.500c-4 0-6 2-6 4.700C6 19.200 8.500 21 12 21s6-1.800 6-4.800c0-2.700-2-4.700-6-4.700z', 'M8 21c7-3 10-8 10-12.500C18 5 15.500 3 12 3S6 5 6 8.500s2.500 5 6 5 5.500-2 6-4'];

export const ART: Record<string, Art> = {
  star: (a, _b, k) => <Polygon points={ring(5, 11, 4.8)} fill={a} stroke={k} strokeWidth={1.2} strokeLinejoin="round" />,
  sparkle: (a) => <Path d="M12 1C13 8 16 11 23 12 16 13 13 16 12 23 11 16 8 13 1 12 8 11 11 8 12 1z" fill={a} />,
  burst: (a, _b, k) => <Polygon points={ring(9, 11.5, 7.6)} fill={a} stroke={k} strokeWidth={1.4} strokeLinejoin="round" />,
  bolt: (a, _b, k) => <Polygon points="14,1 4,14 11,14 9,23 20,9 13,9" fill={a} stroke={k} strokeWidth={1.3} strokeLinejoin="round" />,
  web: (a) => <Path d={webPath(12, 12, 11.5, 8, 3)} stroke={a} strokeWidth={1.1} fill="none" strokeLinecap="round" />,
  spider: (a, b) => <><Path d={LEGS} stroke={a} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /><Ellipse cx={12} cy={15} rx={5} ry={5.6} fill={a} /><Circle cx={12} cy={9} r={3.4} fill={a} /><Path d="M9.8 8.2l1.8 1.4M14.2 8.2l-1.8 1.4" stroke={b} strokeWidth={1.4} strokeLinecap="round" /><Path d="M12 12.4l1.6 2.6-1.6 2.6-1.6-2.6z" fill={b} /></>,
  gear: (a, b, k) => <><Path d={gearPath()} fill={a} stroke={k} strokeWidth={0.8} /><Circle cx={12} cy={12} r={3.6} fill={b} stroke={k} strokeWidth={0.8} /></>,
  nut: (a, b, k) => <><Polygon points="12,2 20.7,7 20.7,17 12,22 3.3,17 3.3,7" fill={a} stroke={k} strokeWidth={1} /><Circle cx={12} cy={12} r={4.4} fill={b} stroke={k} strokeWidth={1} /></>,
  chip: (a, b) => <><Path d="M7 2v20M12 2v20M17 2v20M2 7h20M2 12h20M2 17h20" stroke={b} strokeWidth={1.4} /><Rect x={5} y={5} width={14} height={14} rx={2} fill={a} /><Rect x={9} y={9} width={6} height={6} fill={b} /></>,
  squiggle: (a) => <Path d="M2 14c2-7 5-7 6-1s4 6 5-1 5-7 6 0 2 4 3 2" stroke={a} strokeWidth={2.4} fill="none" strokeLinecap="round" />,
  spiral: (a) => <Path d="M12 12c1-2 4-1 4 2s-4 5-7 3-4-8 0-11 11-1 12 5-3 11-9 11" stroke={a} strokeWidth={2} fill="none" strokeLinecap="round" />,
  pencil: (a, b, k) => <G transform="rotate(45 12 12)"><Rect x={9} y={1} width={6} height={3.5} fill={b} stroke={k} strokeWidth={1} /><Rect x={9} y={4.5} width={6} height={12} fill={a} stroke={k} strokeWidth={1} /><Path d="M9 16.5h6L12 23z" fill="#F6DFC0" stroke={k} strokeWidth={1} strokeLinejoin="round" /><Path d="M11 20.7h2L12 23z" fill={k} /></G>,
  plane: (a, b, k) => <><Path d="M1.5 11L22.5 2 15 21l-4-7z" fill={a} stroke={k} strokeWidth={1.2} strokeLinejoin="round" /><Path d="M22.5 2L11 14v6l3-3.4" fill={b} stroke={k} strokeWidth={1.2} strokeLinejoin="round" /></>,
  heart: (a, _b, k) => <Path d={HEART} fill={a} stroke={k} strokeWidth={1} />,
  bow: (a, b, k) => <><Path d="M11 11C7 5 2 5 2 8v8c0 3 5 3 9-3zM13 11c4-6 9-6 9-3v8c0 3-5 3-9-3z" fill={a} stroke={k} strokeWidth={1.2} strokeLinejoin="round" /><Rect x={9.3} y={8.6} width={5.4} height={6.6} rx={2.2} fill={b} stroke={k} strokeWidth={1.2} /></>,
  paw: (a) => <><Ellipse cx={12} cy={16} rx={5.6} ry={4.8} fill={a} /><Ellipse cx={4.8} cy={10.6} rx={2.2} ry={2.9} fill={a} /><Ellipse cx={9.3} cy={6} rx={2.2} ry={3} fill={a} /><Ellipse cx={14.7} cy={6} rx={2.2} ry={3} fill={a} /><Ellipse cx={19.2} cy={10.6} rx={2.2} ry={2.9} fill={a} /></>,
  dust: (a) => <><Circle cx={7} cy={9} r={3} fill={a} opacity={0.6} /><Circle cx={14} cy={7} r={2} fill={a} opacity={0.8} /><Circle cx={16} cy={15} r={3.4} fill={a} opacity={0.45} /><Circle cx={8} cy={17} r={1.6} fill={a} opacity={0.9} /></>,
  stick: (a, b) => <G transform="rotate(35 12 12)"><Rect x={8.5} y={2} width={7} height={20} rx={2} fill={a} /><Rect x={8.5} y={2} width={7} height={4} rx={2} fill={b} /></G>,
  coin: (a, b, k) => bits(['..xxxx..', '.x####x.', 'x##oo##x', 'x##o###x', 'x##o###x', 'x##oo##x', '.x####x.', '..xxxx..'], a, b, k),
  pixheart: (a, b, k) => bits(['.xx..xx.', 'x##xx##x', 'x#o####x', 'x######x', 'x######x', '.x####x.', '..x##x..', '...xx...'], a, b, k),
  pixstar: (a, b, k) => bits(['...xx...', '...##...', 'xx####xx', 'x##oo##x', '.x####x.', '.x####x.', 'x##xx##x', 'xx....xx'], a, b, k),
  block: (a, b, k) => bits(['xxxxxxxx', 'xo####ox', 'x##oo##x', 'x####o#x', 'x###o##x', 'x######x', 'xo#oo#ox', 'xxxxxxxx'], a, b, k),
  moon: (a) => <Path d="M15.5 2A10.5 10.5 0 1 0 22 16.5 8.8 8.8 0 0 1 15.5 2z" fill={a} />,
  planet: (a, b) => <><Circle cx={12} cy={12} r={6.4} fill={a} /><Ellipse cx={12} cy={12} rx={11} ry={3} stroke={b} strokeWidth={1.7} fill="none" transform="rotate(-22 12 12)" /></>,
  leaf: (a, b) => <><Path d="M3 21C2 9 9 2 22 2c0 13-7 20-19 19z" fill={a} /><Path d="M3 21L15 9M8 16V10.500M11 13h5" stroke={b} strokeWidth={1.3} fill="none" strokeLinecap="round" /></>,
  flower: (a, b) => <>{[0, 72, 144, 216, 288].map((t) => <Ellipse key={t} cx={12} cy={6} rx={3.7} ry={5} fill={a} transform={`rotate(${t} 12 12)`} />)}<Circle cx={12} cy={12} r={3.2} fill={b} /></>,
  donut: (a, b) => <><Circle cx={12} cy={12} r={7.4} stroke="#D79A58" strokeWidth={7} fill="none" /><Circle cx={12} cy={12} r={7.4} stroke={a} strokeWidth={5} fill="none" /><Path d="M6 9l1 1.500M11 4.500l1.500.5M17 7l-.8 1.300M18.500 14l-1.600.2M14 19l-.9-1.300M7 17l1.200-1" stroke={b} strokeWidth={1.4} strokeLinecap="round" /></>,
  candy: (a, b) => <><Path d="M7 12L1.500 7v10zM17 12l5.500-5v10z" fill={b} /><Circle cx={12} cy={12} r={6} fill={a} /><Path d="M8 9c3 0 5 2 5 8M11 6.200c4 1 6 4 5.500 9" stroke={b} strokeWidth={1.500} fill="none" /></>,
  fish: (a, b, k) => <><Path d="M16 12l6-5v10z" fill={b} stroke={k} strokeWidth={1} strokeLinejoin="round" /><Path d="M1.500 12C5 5 13 5 18 12c-5 7-13 7-16.500 0z" fill={a} stroke={k} strokeWidth={1} /><Circle cx={6.500} cy={11} r={1.300} fill={k} /></>,
  shell: (a, b, k) => <><Path d="M12 21L3 13C1 5 7 2.500 12 2.500S23 5 21 13z" fill={a} stroke={k} strokeWidth={1.100} strokeLinejoin="round" /><Path d="M12 20V4M12 20L6 6M12 20l6-14" stroke={b} strokeWidth={1.300} /></>,
  bubble: (a) => <><Circle cx={12} cy={12} r={9.500} stroke={a} strokeWidth={2} fill={a} fillOpacity={0.250} /><Path d="M7 10q1-3 4-4" stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" /></>,
  wavelet: (a) => <Path d="M1 9q3-5 6 0t6 0 6 0 4-3M1 17q3-5 6 0t6 0 6 0 4-3" stroke={a} strokeWidth={2.400} fill="none" strokeLinecap="round" />,
  note: (a, _b, k) => <><Path d="M9 18V5l11-2.500V15" stroke={a} strokeWidth={2.400} fill="none" strokeLinejoin="round" /><Ellipse cx={6} cy={18.500} rx={3.800} ry={3} fill={a} stroke={k} strokeWidth={0.800} /><Ellipse cx={17} cy={15.500} rx={3.800} ry={3} fill={a} stroke={k} strokeWidth={0.800} /></>,
  vinyl: (a, b) => <><Circle cx={12} cy={12} r={10.500} fill="#1A1B20" /><Circle cx={12} cy={12} r={7.500} stroke="#4A4C55" strokeWidth={0.800} fill="none" /><Circle cx={12} cy={12} r={4} fill={a} /><Circle cx={12} cy={12} r={1.100} fill={b} /></>,
  cherry: (a, _b, k) => <><Path d="M7 15C8 8 12 5 17 2.500M17 15c0-6-1-9 0-12.500" stroke="#3F7D3A" strokeWidth={1.600} fill="none" /><Circle cx={6.500} cy={17} r={4.600} fill={a} stroke={k} strokeWidth={1} /><Circle cx={17} cy={17} r={4.600} fill={a} stroke={k} strokeWidth={1} /></>,
  melon: (a, _b, k) => <><Path d="M1.500 8h21c0 7-5 12-10.500 12S1.500 15 1.500 8z" fill="#4E9B47" stroke={k} strokeWidth={1} /><Path d="M4 8h16c0 5-4 9-8 9S4 13 4 8z" fill={a} /><Path d="M8.500 11v1.500M12 12.500V14M15.500 11v1.500" stroke={k} strokeWidth={1.600} strokeLinecap="round" /></>,
  citrus: (a, b) => <><Circle cx={12} cy={12} r={10} fill={a} /><Circle cx={12} cy={12} r={8} fill={b} /><Path d="M12 4.500v15M4.500 12h15M6.700 6.700l10.600 10.600M17.300 6.700L6.700 17.300" stroke={a} strokeWidth={1.500} /></>,
  cloud: (a, _b, k) => <Path d="M6.500 19a5 5 0 0 1-.6-9.900A6.500 6.500 0 0 1 18.300 9 5 5 0 0 1 18 19z" fill={a} stroke={k} strokeWidth={1.100} />,
  sun: (a, _b, k) => <><Path d="M12 .8v4M12 19.200v4M.8 12h4M19.200 12h4M4 4l2.800 2.800M17.200 17.200L20 20M20 4l-2.800 2.800M6.800 17.200L4 20" stroke={a} strokeWidth={2.200} strokeLinecap="round" /><Circle cx={12} cy={12} r={5.600} fill={a} stroke={k} strokeWidth={0.900} /></>,
  drop: (a, _b, k) => <Path d="M12 2c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13z" fill={a} stroke={k} strokeWidth={1.100} />,
  flake: (a) => <Path d="M12 1.500v21M2.900 6.700l18.200 10.600M21.100 6.700L2.900 17.300M9 3.500l3 3 3-3M9 20.500l3-3 3 3M3 11l4-1-1-4M21 13l-4 1 1 4M3 13l4 1-1 4M21 11l-4-1 1-4" stroke={a} strokeWidth={1.500} fill="none" strokeLinecap="round" />,
  balloon: (a, _b, k) => <><Path d="M12 17q-2 3 .5 6" stroke={k} strokeWidth={1.100} fill="none" /><Ellipse cx={12} cy={9} rx={7} ry={8.200} fill={a} stroke={k} strokeWidth={1} /><Path d="M8 7q.6-2.600 2.600-3.600" stroke="#FFFFFF" strokeWidth={1.500} fill="none" strokeLinecap="round" /></>,
  gift: (a, b, k) => <><Rect x={3} y={10} width={18} height={12} rx={1} fill={a} stroke={k} strokeWidth={1} /><Rect x={1.500} y={6.500} width={21} height={4.500} rx={1} fill={a} stroke={k} strokeWidth={1} /><Path d="M12 6.500V22M12 6.500C7 6.500 6 1.500 9 1.500s3 5 3 5 0-5 3-5 2 5-3 5z" stroke={b} strokeWidth={1.900} fill="none" /></>,
  cone: (a, b, k) => <><Path d="M12 1.500L20 21q-8 3-16 0z" fill={a} stroke={k} strokeWidth={1.100} strokeLinejoin="round" /><Path d="M8.500 11l8 3M6.500 16l9 4" stroke={b} strokeWidth={1.900} /><Circle cx={12} cy={2.500} r={2} fill={b} /></>,
  ...Object.fromEntries(DIGITS.map((d, i): [string, Art] => [`d${i}`, (a, _b, k) => <><Path d={d} stroke={k} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" /><Path d={d} stroke={a} strokeWidth={3.400} fill="none" strokeLinecap="round" strokeLinejoin="round" /></>])),
};
function gearPath() {
  let d = '';
  for (let i = 0; i < 8; i++) for (const [r, o] of [[8, -0.26], [11, -0.17], [11, 0.17], [8, 0.26]]) { const t = (Math.PI * 2 * i) / 8 + o; d += `${d ? 'L' : 'M'}${(12 + r * Math.cos(t)).toFixed(1)} ${(12 + r * Math.sin(t)).toFixed(1)}`; }
  return d + 'Z';
}

export const PACKED: Record<Pack, { art: string[]; words: string[] }> = {
  maths: { art: ['sparkle', 'star', 'burst'], words: ['∑', 'π', '√', '∞', '≈', '∫', 'x²', 'Δ'] },
  web: { art: ['web', 'spider', 'web', 'bolt'], words: ['ZAP!', 'BAM!', 'SWING!', 'WHAM!', 'GOTCHA!', 'ZIP!'] },
  robot: { art: ['gear', 'nut', 'chip', 'bolt'], words: ['BEEP', 'BOOP', '0101', 'ZZZT', 'OK!', 'PING'] },
  sketch: { art: ['pencil', 'squiggle', 'spiral', 'plane', 'star'], words: ['ta-da!', 'hmm…', 'yess', 'oops?', 'wheee', 'wow'] },
  kitty: { art: ['bow', 'heart', 'paw', 'sparkle'], words: ['meow', 'purr', 'yay!', 'boop', 'eee!', 'cute'] },
  chalk: { art: ['dust', 'stick', 'star', 'spiral'], words: ['Q.E.D.', '∴', 'let x', 'proof', 'A+', 'why?'] },
  pixel: { art: ['coin', 'pixheart', 'pixstar', 'block'], words: ['+100', '1UP', 'COMBO', 'x9', 'LVL UP', 'HIT!'] },
  stars: { art: ['moon', 'planet', 'sparkle', 'star'], words: ['whoosh', 'zoom', '3AM', 'orbit', '✦', 'dream'] },
  garden: { art: ['leaf', 'flower', 'sparkle', 'heart'], words: ['aah', 'fresh', 'bloom', 'sip', 'ahh', 'mmm'] },
  sweets: { art: ['donut', 'candy', 'heart', 'star'], words: ['yum', 'crunch', 'pop!', 'sugar!', 'nom', 'more!'] },
  numbers: { art: ['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9'], words: ['42', '3.14', 'x10', '007', '99.9%', '1-2-3', '6174', '1729'] },
  ocean: { art: ['fish', 'shell', 'bubble', 'wavelet'], words: ['splash!', 'glub', 'ahoy', 'drip', 'swish', 'plop'] },
  music: { art: ['note', 'vinyl', 'note', 'bolt'], words: ['la la', 'boom', 'tss', 'bass!', 'encore', 'drop it'] },
  fruit: { art: ['cherry', 'melon', 'citrus', 'leaf'], words: ['juicy', 'squish', 'ripe!', 'slurp', 'mango', 'zest'] },
  weather: { art: ['cloud', 'sun', 'drop', 'flake', 'bolt'], words: ['crack!', 'brr', 'gust', 'sunny', 'rumble', 'drizzle'] },
  party: { art: ['balloon', 'gift', 'cone', 'star'], words: ['woo!', 'party', 'cheers', 'oh yes', 'surprise', 'dance'] },
};

export const Sprite = memo(function Sprite({ name, size, a, b, ink = '#14181C' }: { name: string; size: number; a: string; b: string; ink?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24">{ART[name]?.(a, b, ink)}</Svg>;
});

export type IconName = 'dock' | 'left' | 'right' | 'down' | 'enter' | 'home' | 'look' | 'close' | 'dice' | 'endless';
/** Drawn icons, because ◀ and ▶ turn into emoji on some phones. */
export const Icon = memo(function Icon({ name, size, color }: { name: IconName; size: number; color: string }) {
  const s = { stroke: color, strokeWidth: 2.6, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'dock' ? <><Rect x={3} y={4} width={18} height={16} rx={3} {...s} /><Rect x={13.5} y={4.5} width={7} height={15} rx={2} fill={color} /></> : name === 'left' ? <Path d="M17 4L6 12l11 8z" fill={color} /> : name === 'right' ? <Path d="M7 4l11 8-11 8z" fill={color} /> : name === 'down' ? <Path d="M5 9l7 7 7-7" {...s} />
        : name === 'enter' ? <Path d="M20 5v8H5M10 8l-5 5 5 5" {...s} /> : name === 'home' ? <Path d="M4 12l8-8 8 8M6.500 10.500V20h11v-9.500" {...s} /> : name === 'endless' ? <Path d="M12 12C9 7.500 7.500 6.800 5.800 6.800a5.200 5.200 0 0 0 0 10.400c1.700 0 3.200-.7 6.200-5.200s4.500-5.200 6.200-5.200a5.200 5.200 0 0 1 0 10.400c-1.700 0-3.200-.7-6.200-5.200z" {...s} /> : name === 'close' ? <Path d="M6 6l12 12M18 6L6 18" {...s} />
        : name === 'dice' ? <><Rect x={3.500} y={3.500} width={17} height={17} rx={4} {...s} />{[[8, 8], [16, 8], [12, 12], [8, 16], [16, 16]].map(([x, y]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={1.700} fill={color} />)}</>
          : <><Path d="M4 20c0-3 1.500-4.500 4-4.500S12 17 12 18.500 10.500 21 8 21s-4-1-4-1z" fill={color} /><Path d="M11 15L20 3.500" {...s} strokeWidth={3.400} /></>}
    </Svg>
  );
});
