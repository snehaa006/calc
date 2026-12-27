/** The wallpaper behind the keys, and the trim around the display. */
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, Pattern as Tile, Rect, Text } from 'react-native-svg';
import { ART, PACKED, webPath } from './sprites';
import { stream } from './genes';
import { mix } from './color';
import type { Theme } from './theme';

const FORMULAS = ['e^iπ + 1 = 0', 'a² + b² = c²', '∫ eˣ dx = eˣ + C', 'F = ma', 'E = mc²', 'sin²θ + cos²θ = 1', 'Σ 1/n² = π²/6', 'PV = nRT', 'v² = u² + 2as', 'lim (1+1/n)ⁿ = e', 'nCr = n!/r!(n−r)!', 'λ = h/p', 'd/dx ln x = 1/x', 'A = πr²'];

export const Backdrop = memo(function Backdrop({ t, w, h }: { t: Theme; w: number; h: number }) {
  if (t.pattern === 'none') return null;
  const r = stream(t.id + t.pattern), soft = mix(t.body, t.bodyInk, 0.14), dark = mix(t.body, '#000000', 0.22);
  const scatter = (step: number, draw: (x: number, y: number, i: number) => React.ReactNode) => {
    const out: React.ReactNode[] = [];
    let i = 0;
    for (let y = step / 2; y < h; y += step) for (let x = (Math.round(y / step) % 2 ? 0 : step / 2); x < w + step / 2; x += step) out.push(draw(x + (r() - 0.5) * step * 0.4, y + (r() - 0.5) * step * 0.4, i++));
    return out;
  };
  const sprite = (name: string, x: number, y: number, s: number, turn: number, key: number) => <G key={key} transform={`translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${turn.toFixed(0)}) scale(${(s / 24).toFixed(2)}) translate(-12 -12)`}>{ART[name]?.(soft, mix(t.body, t.bodyInk, 0.05), soft)}</G>;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={w} height={h}>
        {t.pattern === 'web' && <><Path d={webPath(w, 0, Math.hypot(w, h) * 0.95, 9, 13, Math.PI / 2, Math.PI / 2)} stroke={dark} strokeWidth={2} fill="none" /><Path d={webPath(0, h, w * 0.8, 6, 6, -Math.PI / 2, Math.PI / 2)} stroke={dark} strokeWidth={2} fill="none" /></>}
        {t.pattern === 'panels' && <>
          <Path d={`M0 ${h * 0.34}H${w * 0.3}l16 16H${w}M${w * 0.72} 0v${h * 0.12}l-14 14v${h * 0.5}M0 ${h * 0.7}h${w * 0.2}l10 -10H${w}`} stroke={dark} strokeWidth={3} fill="none" />
          {scatter(92, (x, y, i) => <G key={i}><Circle cx={x} cy={y} r={5} fill={dark} /><Line x1={x - 3} y1={y - 3} x2={x + 3} y2={y + 3} stroke={soft} strokeWidth={1.6} /></G>)}
        </>}
        {t.pattern === 'scribbles' && scatter(64, (x, y, i) => sprite(['squiggle', 'spiral', 'star', 'pencil', 'plane'][i % 5], x, y, 30, r() * 80 - 40, i))}
        {t.pattern === 'hearts' && scatter(50, (x, y, i) => sprite(i % 3 ? 'heart' : PACKED[t.pack].art[0], x, y, i % 3 ? 17 : 27, r() * 40 - 20, i))}
        {t.pattern === 'stars' && scatter(56, (x, y, i) => sprite(i % 7 === 0 ? 'moon' : i % 3 ? 'sparkle' : 'star', x, y, 9 + r() * 18, r() * 60, i))}
        {t.pattern === 'formulas' && scatter(92, (x, y, i) => <Text key={i} x={x - 40} y={y} fontSize={15 + r() * 5} fontFamily={t.font.math} fill={mix(t.body, t.bodyInk, 0.24)} transform={`rotate(${(r() * 24 - 12).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})`}>{FORMULAS[i % FORMULAS.length]}</Text>)}
        {t.pattern === 'waves' && Array.from({ length: Math.ceil(h / 26) }, (_, i) => { let d = `M-20 ${i * 26}`; for (let x = -20; x < w + 40; x += 40) d += `q10 -12 20 0t20 0`; return <Path key={i} d={d} stroke={soft} strokeWidth={3} fill="none" />; })}
        {t.pattern === 'halftone' && <><Defs><Tile id="ht" width={14} height={14} patternUnits="userSpaceOnUse"><Circle cx={3.500} cy={3.500} r={2.600} fill={soft} /><Circle cx={10.500} cy={10.500} r={2.600} fill={soft} /></Tile></Defs><Rect width={w} height={h} fill="url(#ht)" /></>}
        {t.pattern === 'gingham' && <><Defs><Tile id="gg" width={28} height={28} patternUnits="userSpaceOnUse"><Rect width={14} height={28} fill={soft} opacity={0.6} /><Rect width={28} height={14} fill={soft} opacity={0.6} /></Tile></Defs><Rect width={w} height={h} fill="url(#gg)" /></>}
        {t.pattern === 'clouds' && <Clouds w={w} h={h} body={t.body} />}
      </Svg>
    </View>
  );
});

function Clouds({ w, h, body }: { w: number; h: number; body: string }) {
  const u = 8, cloud = (x: number, y: number) => `M${x + 2 * u} ${y}h${4 * u}v${u}h${2 * u}v${u}h${2 * u}v${2 * u}h${-10 * u}v${-2 * u}h${2 * u}z`;
  const ground = h - 5 * u, hill = (x: number, n: number) => Array.from({ length: n }, (_, i) => `M${x + i * u * 2} ${ground - i * u}h${(n * 2 - i) * 2 * u - i * 2 * u}v${u}h${-((n * 2 - i) * 2 * u - i * 2 * u)}z`).join('');
  return (
    <>
      <Path d={cloud(w * 0.06, h * 0.03) + cloud(w * 0.62, h * 0.09) + cloud(w * 0.3, h * 0.5) + cloud(w * 0.8, h * 0.62) + cloud(-20, h * 0.74)} fill={mix(body, '#FFFFFF', 0.7)} />
      <Path d={hill(-30, 9) + hill(w * 0.5, 13)} fill="#57B55A" />
      <Rect x={0} y={ground + u} width={w} height={6 * u} fill="#8B5A2B" /><Rect x={0} y={ground + u} width={w} height={u} fill="#3F9E45" />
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
