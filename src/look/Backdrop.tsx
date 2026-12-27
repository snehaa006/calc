/** The wallpaper behind the keys, the layers laid over it, and the trim around the display. */
import React, { ReactNode, memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, Pattern as Tile, Polygon, Rect, Text } from 'react-native-svg';
import { ART, DIGITS, PACKED, webPath } from './sprites';
import { stream } from './genes';
import { contrast, mix } from './color';
import type { Layer } from './recipe';
import { PACKS, Theme } from './theme';

const FORMULAS = ['e^iπ + 1 = 0', 'a² + b² = c²', '∫ eˣ dx = eˣ + C', 'F = ma', 'E = mc²', 'sin²θ + cos²θ = 1', 'Σ 1/n² = π²/6', 'PV = nRT', 'v² = u² + 2as', 'lim (1+1/n)ⁿ = e', 'nCr = n!/r!(n−r)!', 'λ = h/p', 'd/dx ln x = 1/x', 'A = πr²'];
const TAU = Math.PI * 2;
/** Pictures with a right way up, or that already fill the screen. */
const UPRIGHT = ['clouds', 'web', 'sunburst', 'panels', 'formulas', 'spiro'];
/** Never draw more layers than this, however long the number was. */
const MOST_LAYERS = 10;
const f = (v: number) => v.toFixed(1);
const curve = (n: number, at: (k: number) => [number, number]) => `M${Array.from({ length: n + 1 }, (_, i) => at(i / n).map(f).join(' ')).join('L')}`;

/** Wallpaper has to stay behind the writing: fade a colour into the body until text reads on top of it. */
export function veil(t: Theme, wish: string, k: number): string {
  for (let q = k; q > 0.02; q -= 0.03) { const c = mix(t.body, wish, q); if (contrast(c, t.bodyInk) >= 4.5 && contrast(c, t.bodyDim) >= 3.6) return c; }
  return mix(t.body, wish, 0.02);
}

export const Backdrop = memo(function Backdrop({ t, w, h }: { t: Theme; w: number; h: number }) {
  if (t.pattern === 'none' && !t.layers.length) return null;
  const s = t.weave, plain = !s, upright = UPRIGHT.includes(t.pattern);
  // Big screens get bigger wallpaper, not ten times as much of it.
  const zoom = (plain ? 1 : 0.8 + ((s % 97) / 96) * 1.1) * Math.max(1, Math.sqrt((w * h) / 700000)), lean = plain || upright ? 0 : ((Math.floor(s / 97) % 19) - 9) * 5;
  const reach = lean ? Math.hypot(w, h) : 0, W = (reach || w) / zoom, H = (reach || h) / zoom, zoomed = !upright || t.pattern === 'formulas';
  const id = `p${t.id.replace(/\W/g, '')}${Math.round(w)}`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={w} height={h}>
        {t.pattern !== 'none' && <G transform={zoomed ? `translate(${f(w / 2)} ${f(h / 2)}) rotate(${lean}) scale(${zoom.toFixed(3)}) translate(${f(-W / 2)} ${f(-H / 2)})` : undefined}><Wallpaper t={t} w={zoomed ? W : w} h={zoomed ? H : h} id={id} /></G>}
        {t.layers.slice(-MOST_LAYERS).map((l, i) => <G key={i}>{overlay(t, l, w, h)}</G>)}
      </Svg>
    </View>
  );
});

function Wallpaper({ t, w, h, id }: { t: Theme; w: number; h: number; id: string }) {
  const s = t.weave, r = stream(`${t.pattern}${s}`), strong = s ? 0.1 + ((s % 13) / 12) * 0.12 : 0.14, soft = veil(t, t.bodyInk, strong), dark = veil(t, t.dark ? '#FFFFFF' : '#000000', s ? 0.12 + ((s % 7) / 6) * 0.12 : 0.22), tint = (k: number) => veil(t, t.pop[k % t.pop.length] ?? t.bodyInk, 0.34);
  const scatter = (step: number, draw: (x: number, y: number, i: number) => ReactNode) => {
    const out: ReactNode[] = [];
    let i = 0;
    for (let y = step / 2; y < h; y += step) for (let x = (Math.round(y / step) % 2 ? 0 : step / 2); x < w + step / 2; x += step) out.push(draw(x + (r() - 0.5) * step * 0.4, y + (r() - 0.5) * step * 0.4, i++));
    return out;
  };
  const sprite = (name: string, x: number, y: number, size: number, turn: number, key: number, fill = soft) => <G key={key} transform={`translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${turn.toFixed(0)}) scale(${(size / 24).toFixed(2)}) translate(-12 -12)`}>{ART[name]?.(fill, veil(t, t.bodyInk, 0.05), fill)}</G>;
  const tile = (tw: number, th: number, inner: ReactNode) => <><Defs><Tile id={id} width={tw} height={th} patternUnits="userSpaceOnUse">{inner}</Tile></Defs><Rect width={w} height={h} fill={`url(#${id})`} /></>;
  const numeral = (d: string, x: number, y: number, size: number, turn: number, key: number, fill = soft) => <G key={key} transform={`translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${turn.toFixed(0)}) scale(${(size / 24).toFixed(2)}) translate(-12 -12)`}><Path d={DIGITS[Number(d)]} stroke={fill} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" /></G>;
  switch (t.pattern) {
    case 'web': return <><Path d={webPath(w, 0, Math.hypot(w, h) * 0.95, s ? 6 + (s % 7) : 9, s ? 8 + (s % 9) : 13, Math.PI / 2, Math.PI / 2)} stroke={dark} strokeWidth={2} fill="none" /><Path d={webPath(0, h, w * 0.8, 6, 6, -Math.PI / 2, Math.PI / 2)} stroke={dark} strokeWidth={2} fill="none" /></>;
    case 'panels': return <>
      <Path d={`M0 ${h * 0.34}H${w * 0.3}l16 16H${w}M${w * 0.72} 0v${h * 0.12}l-14 14v${h * 0.5}M0 ${h * 0.7}h${w * 0.2}l10 -10H${w}`} stroke={dark} strokeWidth={3} fill="none" />
      {scatter(92, (x, y, i) => <G key={i}><Circle cx={x} cy={y} r={5} fill={dark} /><Line x1={x - 3} y1={y - 3} x2={x + 3} y2={y + 3} stroke={soft} strokeWidth={1.6} /></G>)}
    </>;
    case 'scribbles': return <>{scatter(64, (x, y, i) => sprite(['squiggle', 'spiral', 'star', 'pencil', 'plane'][i % 5], x, y, 30, r() * 80 - 40, i))}</>;
    case 'hearts': return <>{scatter(50, (x, y, i) => sprite(i % 3 ? 'heart' : PACKED[t.pack].art[0], x, y, i % 3 ? 17 : 27, r() * 40 - 20, i))}</>;
    case 'stars': return <>{scatter(56, (x, y, i) => sprite(i % 7 === 0 ? 'moon' : i % 3 ? 'sparkle' : 'star', x, y, 9 + r() * 18, r() * 60, i))}</>;
    case 'formulas': return <>{scatter(92, (x, y, i) => <Text key={i} x={x - 40} y={y} fontSize={15 + r() * 5} fontFamily={t.font.math} fill={veil(t, t.bodyInk, 0.24)} transform={`rotate(${(r() * 24 - 12).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})`}>{FORMULAS[(i + s) % FORMULAS.length]}</Text>)}</>;
    case 'waves': return <>{Array.from({ length: Math.ceil(h / 26) + 1 }, (_, i) => { let d = `M-20 ${i * 26}`; for (let x = -20; x < w + 40; x += 40) d += `q10 -${s ? 5 + (s % 14) : 12} 20 0t20 0`; return <Path key={i} d={d} stroke={soft} strokeWidth={3} fill="none" />; })}</>;
    case 'halftone': return tile(14, 14, <><Circle cx={3.5} cy={3.5} r={2.6} fill={soft} /><Circle cx={10.5} cy={10.5} r={s ? 1 + (s % 5) * 0.5 : 2.6} fill={soft} /></>);
    case 'gingham': return tile(28, 28, <><Rect width={14} height={28} fill={soft} opacity={0.6} /><Rect width={28} height={14} fill={soft} opacity={0.6} /></>);
    case 'clouds': return <Clouds w={w} h={h} t={t} r={r} />;
    case 'digits': return <>{scatter(s % 3 === 1 ? 34 : 46, (x, y, i) => numeral(t.digits[i % t.digits.length], x, y, 16 + r() * (s % 3 === 1 ? 10 : 26), (r() - 0.5) * (s ? s % 90 : 40), i, i % 6 ? soft : tint(i)))}</>;
    case 'zigzag': { const a = 8 + (s % 5) * 3; return <>{Array.from({ length: Math.ceil(h / 24) + 2 }, (_, i) => { let d = `M-10 ${i * 24}`; for (let x = -10; x < w + 20; x += 24) d += `l12 -${a}l12 ${a}`; return <Path key={i} d={d} stroke={i % 3 ? soft : tint(1)} strokeWidth={3.4} fill="none" strokeLinejoin="round" />; })}</>; }
    case 'triangles': { const q = 44; return <>{Array.from({ length: Math.ceil(h / q) * (Math.ceil(w / q) + 1) }, (_, i) => { const n = Math.ceil(w / q) + 1, x = (i % n) * q, y = Math.floor(i / n) * q, k = r(); return k < 0.42 ? null : <Polygon key={i} points={k < 0.7 ? `${x},${y} ${x + q},${y} ${x},${y + q}` : `${x + q},${y} ${x + q},${y + q} ${x},${y + q}`} fill={k > 0.94 ? tint(i) : k > 0.6 ? soft : veil(t, t.bodyInk, 0.07)} />; })}</>; }
    case 'bubbles': return <>{scatter(62, (x, y, i) => <Circle key={i} cx={x} cy={y} r={6 + r() * 24} stroke={i % 5 ? soft : tint(i)} strokeWidth={2.4} fill={i % 3 ? 'none' : veil(t, t.bodyInk, 0.06)} />)}</>;
    case 'grid': { const q = 18 + (s % 4) * 6; return tile(q * 4, q * 4, <><Path d={`M0 ${q}H${q * 4}M0 ${q * 2}H${q * 4}M0 ${q * 3}H${q * 4}M${q} 0V${q * 4}M${q * 2} 0V${q * 4}M${q * 3} 0V${q * 4}`} stroke={veil(t, t.bodyInk, 0.09)} strokeWidth={1} /><Path d={`M0 0H${q * 4}M0 0V${q * 4}`} stroke={dark} strokeWidth={2.4} /></>); }
    case 'plaid': { const q = 46; return tile(q, q, <><Rect width={q * 0.4} height={q} fill={soft} opacity={0.5} /><Rect width={q} height={q * 0.4} fill={soft} opacity={0.5} /><Path d={`M${q * 0.7} 0V${q}M0 ${q * 0.7}H${q}`} stroke={tint(s)} strokeWidth={2} /><Path d={`M${q * 0.8} 0V${q}M0 ${q * 0.8}H${q}`} stroke={tint(s + 1)} strokeWidth={1.2} /></>); }
    case 'rain': return <Path d={scatter(26, () => null).map(() => { const x = r() * w, y = r() * h, l = 10 + r() * 26; return `M${f(x)} ${f(y)}l${f(-l * 0.3)} ${f(l)}`; }).join('')} stroke={soft} strokeWidth={2} strokeLinecap="round" />;
    case 'contour': { const cx = w * r(), cy = h * r(), a = r() * 6, b = r() * 6; return <>{Array.from({ length: Math.min(26, Math.ceil(Math.hypot(w, h) / 30)) }, (_, i) => <Path key={i} d={curve(60, (k) => { const q = k * TAU, R = (i + 1) * 30 * (1 + 0.16 * Math.sin(3 * q + a + i * 0.12) + 0.1 * Math.sin(5 * q + b)); return [cx + Math.cos(q) * R, cy + Math.sin(q) * R]; })} stroke={i % 5 === 4 ? dark : soft} strokeWidth={i % 5 === 4 ? 2.6 : 1.5} fill="none" />)}</>; }
    case 'confetti': return <>{scatter(38, (x, y, i) => { const c = i % 4 ? soft : tint(i), turn = `rotate(${(r() * 180).toFixed(0)} ${f(x)} ${f(y)})`; return i % 3 === 0 ? <Circle key={i} cx={x} cy={y} r={3 + r() * 3} fill={c} /> : i % 3 === 1 ? <Rect key={i} x={x - 6} y={y - 2.5} width={12} height={5} rx={1.5} fill={c} transform={turn} /> : <Path key={i} d={`M${f(x - 8)} ${f(y)}q4 -7 8 0t8 0`} stroke={c} strokeWidth={2.6} fill="none" transform={turn} />; })}</>;
    case 'bricks': { const bw = 36 + (s % 4) * 8, bh = 18 + (s % 3) * 4; return tile(bw, bh * 2, <><Path d={`M0 1H${bw}M0 ${bh + 1}H${bw}M1 0V${bh}M${bw / 2} ${bh}V${bh * 2}`} stroke={dark} strokeWidth={2.4} /></>); }
    case 'sunburst': { const n = 9 + (s % 10), cx = s ? w * (((s >> 3) % 5) / 4) : w / 2, cy = s ? h * (((s >> 5) % 4) / 3) : h * 0.3, R = Math.hypot(w, h) * 1.1; return <Path d={Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, b = a + Math.PI / n; return `M${f(cx)} ${f(cy)}L${f(cx + R * Math.cos(a))} ${f(cy + R * Math.sin(a))}L${f(cx + R * Math.cos(b))} ${f(cy + R * Math.sin(b))}Z`; }).join('')} fill={veil(t, t.bodyInk, strong * 0.7)} />; }
    case 'spiro': return <>{[0, 1, 2].map((i) => <Path key={i} d={spiro(w * r(), h * (0.15 + i * 0.35), Math.min(260, w * 0.62) * (0.7 + r() * 0.6), r)} stroke={i === 1 ? tint(s) : soft} strokeWidth={1.6} fill="none" />)}</>;
    case 'maze': { const q = 24, n = Math.ceil(w / q); return <Path d={Array.from({ length: n * Math.ceil(h / q) }, (_, i) => { const x = (i % n) * q, y = Math.floor(i / n) * q; return s % 2 ? (r() < 0.5 ? `M${x} ${y}l${q} ${q}` : `M${x + q} ${y}l${-q} ${q}`) : r() < 0.5 ? `M${x + q / 2} ${y}a${q / 2} ${q / 2} 0 0 1 ${-q / 2} ${q / 2}M${x + q} ${y + q / 2}a${q / 2} ${q / 2} 0 0 0 ${-q / 2} ${q / 2}` : `M${x + q / 2} ${y}a${q / 2} ${q / 2} 0 0 0 ${q / 2} ${q / 2}M${x} ${y + q / 2}a${q / 2} ${q / 2} 0 0 1 ${q / 2} ${q / 2}`; }).join('')} stroke={soft} strokeWidth={2.8} fill="none" strokeLinecap="round" />; }
    case 'signs': return <Path d={scatter(40, () => null).map((_, i) => { const n = Math.max(1, Math.ceil(w / 40)), x = (i % n) * 40 + 20, y = Math.floor(i / n) * 40 + 20, k = Math.floor(r() * 4), z = 8; return k === 0 ? `M${x - z} ${y}h${2 * z}M${x} ${y - z}v${2 * z}` : k === 1 ? `M${x - z} ${y}h${2 * z}` : k === 2 ? `M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12` : `M${x - z} ${y}h${2 * z}M${x} ${y - 6.500}v.1M${x} ${y + 6.500}v.1`; }).join('')} stroke={soft} strokeWidth={4} strokeLinecap="round" />;
    default: return null;
  }
}

/** The curve a pen draws through a wheel rolling inside a ring, with the wheel's size left to chance. */
export function spiro(cx: number, cy: number, R: number, r: () => number): string {
  const teeth = 5 + Math.floor(r() * 13), wheel = 2 + Math.floor(r() * (teeth - 3)), k = wheel / teeth, pen = 0.45 + r() * 0.5, g = (a: number, b: number): number => (b ? g(b, a % b) : a), laps = wheel / g(teeth, wheel);
  return curve(Math.min(420, 46 * laps + 60), (q) => { const a = q * laps * TAU; return [cx + R * ((1 - k) * Math.cos(a) + pen * k * Math.cos(((1 - k) / k) * a)), cy + R * ((1 - k) * Math.sin(a) - pen * k * Math.sin(((1 - k) / k) * a))]; });
}

/** One layer: something with its own seed, laid over whatever is already there. */
function overlay(t: Theme, l: Layer, w: number, h: number): ReactNode {
  const r = stream(`${l.kind}|${l.seed}`), c = veil(t, t.pop[l.tint % t.pop.length] ?? t.bodyInk, 0.3 + r() * 0.2), c2 = veil(t, t.pop[(l.tint + 1) % t.pop.length] ?? t.bodyInk, 0.26), S = Math.min(560, Math.min(w, h)), x = w * r(), y = h * r(), dots = (n: number, at: (k: number) => [number, number, number]) => Array.from({ length: n }, (_, i) => { const [px, py, q] = at(i / n); return <Circle key={i} cx={px} cy={py} r={q} fill={i % 3 ? c : c2} />; });
  switch (l.kind) {
    case 0: return <Path d={spiro(x, y, S * (0.25 + r() * 0.4), r)} stroke={c} strokeWidth={1.8} fill="none" />;
    case 1: { const n = 4 + Math.floor(r() * 6), left = r() < 0.5, cx = left ? 0 : w, cy = r() < 0.5 ? 0 : h, R = Math.hypot(w, h); return <Path d={Array.from({ length: n }, (_, i) => { const base = (left ? (cy ? -0.25 : 0) : cy ? 0.5 : 0.25) * TAU, a = base + ((i + 0.15) / n) * (TAU / 4), b = a + TAU / 4 / n / 2.2; return `M${cx} ${cy}L${f(cx + R * Math.cos(a))} ${f(cy + R * Math.sin(a))}L${f(cx + R * Math.cos(b))} ${f(cy + R * Math.sin(b))}Z`; }).join('')} fill={c} />; }
    case 2: { const R = S * (0.12 + r() * 0.28); return <><Circle cx={x} cy={y} r={R} fill={c} />{r() < 0.6 && <Circle cx={x + R * (r() - 0.5)} cy={y - R * 0.3} r={R * (0.3 + r() * 0.4)} fill={c2} />}</>; }
    case 3: { const n = 1 + Math.floor(r() * 3), g = 14 + r() * 40, a = r() * 180; return <>{Array.from({ length: n }, (_, i) => <Rect key={i} x={-w} y={y + i * g * 1.7} width={w * 3} height={g} fill={i % 2 ? c2 : c} transform={`rotate(${a.toFixed(0)} ${f(w / 2)} ${f(h / 2)})`} />)}</>; }
    case 4: { const p = 1 + r() * 3, q = 1 + r() * 3, o = r() * 6, big = 3 + r() * 9; return <>{dots(34, (k) => [w * (0.5 + 0.55 * Math.sin(p * k * TAU + o)), h * (0.5 + 0.5 * Math.cos(q * k * TAU)), big * (0.4 + 0.6 * Math.abs(Math.sin(k * 9)))])}</>; }
    case 5: return <>{Array.from({ length: 4 + Math.floor(r() * 7) }, (_, i) => { const a = w * r(), b = h * r(), z = S * (0.06 + r() * 0.16); return <Polygon key={i} points={[0, 1, 2].map((k) => { const q = (k / 3 + r() * 0.2) * TAU; return `${f(a + z * Math.cos(q))},${f(b + z * Math.sin(q))}`; }).join(' ')} fill={i % 2 ? c : c2} />; })}</>;
    case 6: { const g = 9 + r() * 22, n = 3 + Math.floor(r() * 9); return <>{Array.from({ length: n }, (_, i) => <Circle key={i} cx={x} cy={y} r={(i + 1) * g} stroke={i % 2 ? c2 : c} strokeWidth={g * (0.2 + (l.seed % 5) * 0.08)} fill="none" />)}</>; }
    case 7: { const a = r() * 6, b = r() * 6, amp = h * (0.05 + r() * 0.12), n = 1 + Math.floor(r() * 3), thick = 8 + r() * 30; return <>{Array.from({ length: n }, (_, i) => <Path key={i} d={curve(40, (k) => [w * (k * 1.1 - 0.05), y + i * thick * 1.5 + amp * Math.sin(k * 5 + a) + amp * 0.5 * Math.sin(k * 11 + b)])} stroke={i % 2 ? c2 : c} strokeWidth={thick} fill="none" strokeLinecap="round" />)}</>; }
    case 8: { const z = S * (0.4 + r() * 0.7); return <G transform={`translate(${f(x)} ${f(y)}) rotate(${(r() * 60 - 30).toFixed(0)}) scale(${(z / 24).toFixed(2)}) translate(-12 -12)`}><Path d={DIGITS[Number(t.digits[l.seed % t.digits.length])]} stroke={c} strokeWidth={2 + r() * 2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></G>; }
    case 9: { const art = PACKED[PACKS[l.seed % PACKS.length]].art; return <>{Array.from({ length: 5 + Math.floor(r() * 7) }, (_, i) => { const z = 26 + r() * 50; return <G key={i} transform={`translate(${f(w * r())} ${f(h * r())}) rotate(${(r() * 90 - 45).toFixed(0)}) scale(${(z / 24).toFixed(2)}) translate(-12 -12)`}>{ART[art[i % art.length]]?.(i % 2 ? c : c2, veil(t, t.bodyInk, 0.05), c)}</G>; })}</>; }
    case 10: { const n = 9, g = S * (0.035 + r() * 0.03); return <>{Array.from({ length: n * n }, (_, i) => { const a = i % n, b = Math.floor(i / n), q = 1 - Math.hypot(a - 4, b - 4) / 6; return q > 0.05 ? <Circle key={i} cx={x + (a - 4) * g} cy={y + (b - 4) * g} r={g * 0.52 * q} fill={c} /> : null; })}</>; }
    case 11: { const n = 7 + Math.floor(r() * 9), up = r() < 0.75; return <Path d={Array.from({ length: n }, (_, i) => { const z = h * (0.04 + r() * 0.2); return `M${f((i * w) / n)} ${up ? h : 0}v${f(up ? -z : z)}h${f(w / n + 0.5)}v${f(up ? z : -z)}z`; }).join('')} fill={c} />; }
    default: { const p = 2 + Math.floor(r() * 7), R = S * (0.16 + r() * 0.3), o = r() * 6; return <Path d={`${curve(150, (k) => { const a = k * TAU, q = R * (0.25 + 0.75 * Math.abs(Math.cos((p * a) / 2 + o))); return [x + q * Math.cos(a), y + q * Math.sin(a)]; })}Z`} fill={c} />; }
  }
}

/** Blocky hills and clouds. The seed moves them about and picks the season. */
function Clouds({ w, h, t, r }: { w: number; h: number; t: Theme; r: () => number }) {
  const own = t.weave > 0, u = 8, cloud = (x: number, y: number) => `M${x + 2 * u} ${y}h${4 * u}v${u}h${2 * u}v${u}h${2 * u}v${2 * u}h${-10 * u}v${-2 * u}h${2 * u}z`;
  const ground = h - 5 * u, hill = (x: number, n: number) => Array.from({ length: n }, (_, i) => `M${x + i * u * 2} ${ground - i * u}h${(n * 2 - i) * 2 * u - i * 2 * u}v${u}h${-((n * 2 - i) * 2 * u - i * 2 * u)}z`).join('');
  const spots: [number, number][] = own ? Array.from({ length: 4 + (t.weave % 5) }, () => [w * r() - 20, h * r() * 0.8]) : [[w * 0.06, h * 0.03], [w * 0.62, h * 0.09], [w * 0.3, h * 0.5], [w * 0.8, h * 0.62], [-20, h * 0.74]];
  const [grass, turf, soil] = own ? [veil(t, t.pop[0] ?? t.bodyInk, 0.6), veil(t, t.pop[1 % t.pop.length] ?? t.bodyInk, 0.6), veil(t, '#5B3A20', 0.6)] : ['#57B55A', '#3F9E45', '#8B5A2B'];
  return (
    <>
      <Path d={spots.map(([x, y]) => cloud(x, y)).join('')} fill={own ? veil(t, t.dark ? '#FFFFFF' : mix(t.body, '#FFFFFF', 0.9), 0.5) : mix(t.body, '#FFFFFF', 0.7)} />
      <Path d={hill(own ? w * r() - 90 : -30, own ? 5 + Math.floor(r() * 8) : 9) + hill(own ? w * r() : w * 0.5, own ? 6 + Math.floor(r() * 9) : 13)} fill={grass} />
      <Rect x={0} y={ground + u} width={w} height={6 * u} fill={soil} /><Rect x={0} y={ground + u} width={w} height={u} fill={turf} />
    </>
  );
}

/** Corner webs, chalk smudges and the like, laid over the display's own colour. */
export const DisplayTrim = memo(function DisplayTrim({ t, w, h }: { t: Theme; w: number; h: number }) {
  if (!w) return null;
  const faint = mix(t.lcd, t.lcdInk, 0.13);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={w} height={h}>
        {t.pack === 'web' && <><Path d={webPath(0, 0, 118, 5, 5, 0, Math.PI / 2)} stroke={mix(t.lcd, t.lcdInk, 0.22)} strokeWidth={1.4} fill="none" /><Path d={webPath(w, h, 84, 4, 4, Math.PI, Math.PI / 2)} stroke={mix(t.lcd, t.lcdInk, 0.22)} strokeWidth={1.4} fill="none" /></>}
        {t.frame === 'bolted' && Array.from({ length: Math.ceil(h / 4) }, (_, i) => <Line key={i} x1={0} x2={w} y1={i * 4} y2={i * 4} stroke={faint} strokeWidth={1} opacity={0.6} />)}
        {t.frame === 'board' && <Path d={`M${w * 0.1} ${h * 0.2}q${w * 0.2} -18 ${w * 0.4} 0M${w * 0.5} ${h * 0.55}q${w * 0.2} 16 ${w * 0.42} -6M${w * 0.08} ${h * 0.82}q${w * 0.2} -16 ${w * 0.3} 4`} stroke={faint} strokeWidth={26} strokeLinecap="round" fill="none" opacity={0.55} />}
        {t.frame === 'pixel' && Array.from({ length: 26 }, (_, i) => { const r = stream(`${t.id}${i}`); return <Rect key={i} x={Math.round((r() * w) / 4) * 4} y={Math.round((r() * h) / 4) * 4} width={4} height={4} fill={mix(t.lcd, t.lcdInk, 0.3)} />; })}
      </Svg>
    </View>
  );
});
