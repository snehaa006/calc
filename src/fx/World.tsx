/** Fifteen places a sum can find itself. Each is a few big layers, so they stay smooth on a phone. */
import React, { ReactNode, memo, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import { Fixed, Fly } from './film';
import { CUE, Plan, between, drive, twists } from './performance';
import { FAMOUS } from './identities';
import type { Pose } from './forge';
import { ART, PACKED } from '../look/sprites';
import { spiro } from '../look/Backdrop';
import { stream } from '../look/genes';
import { contrast, mix, readable, tone } from '../look/color';
import type { Theme } from '../look/theme';
import { MathView } from '../math/MathView';
import { toCells } from '../math/cells';
import { parse } from '../engine/parse';

export type Colors = { bg: string; a: string; b: string; c: string; ink: string };
const TAU = Math.PI * 2;
/** Seven ways to colour a stage: three from the look being worn, four from the number itself. */
export function stageColors(plan: Plan, t: Theme): Colors {
  const h = (plan.n * 137.508) % 360, [p, q, s] = [0, 1, 2].map((i) => t.pop[i % t.pop.length] ?? '#FFD54A');
  // Whoever is on stage has to show up against it.
  const by = (bg: string, ...cast: string[]): Colors => { const [a, b, c] = cast.map((x) => (contrast(x, bg) < 2.2 ? readable(bg, x, 3) : x)); return { bg, a, b, c, ink: readable(bg, undefined) }; };
  // Some numbers bring colours of their own, from anywhere on the wheel.
  if (twists(plan, 'hues', 1).length) { const r = stream(`hues${plan.id}`), dark = plan.skin === 3 || r() < 0.6, any = () => r() * 360; return by(dark ? tone(0.1 + r() * 0.16, 0.03 + r() * 0.09, any()) : tone(0.8 + r() * 0.14, 0.04 + r() * 0.12, any()), ...[0, 1, 2].map(() => tone(dark ? 0.7 + r() * 0.2 : 0.4 + r() * 0.25, 0.12 + r() * 0.13, any()))); }
  // Neon needs the lights off.
  switch (plan.skin === 3 && plan.palette !== 6 ? (plan.palette % 2 ? 3 : 0) : plan.palette) {
    case 0: return by(mix(t.body, '#04050A', 0.84), p, q, s);
    case 1: return by(t.body, p, q, s);
    case 2: return by(t.keys.go.face, t.keys.op.face, t.keys.wipe.face, t.lcd);
    case 3: return by(tone(0.17, 0.07, h), tone(0.8, 0.2, h), tone(0.72, 0.22, h + 130), tone(0.86, 0.18, h + 230));
    case 4: return by(tone(0.9, 0.08, h), tone(0.68, 0.2, h + 180), tone(0.74, 0.18, h + 80), tone(0.42, 0.13, h));
    case 5: return by(tone(0.6, 0.23, h), '#FFFFFF', tone(0.24, 0.09, h), tone(0.87, 0.17, h + 70));
    default: return by('#0A0A0C', '#FFFFFF', tone(0.68, 0.25, h), '#6E6E78');
  }
}

type Props = { plan: Plan; clock: Animated.Value; D: number; w: number; h: number; C: Colors; t: Theme; words: string };
export const World = memo(function World(p: Props) { const [scene] = useState(() => build(p)); return <View style={StyleSheet.absoluteFill}>{scene}</View>; });

const cycle = (phase: number, turns: number) => (t: number) => (((drive(t) * turns + phase) % 1) + 1) % 1;
const show = (p: number) => Math.min(1, p * 6) * (1 - between(p, 0.84, 0.95));
/** Something rushing at the camera, over and over. */
const rush = (phase: number, turns: number, twist = 0, most = 90): ((t: number) => Pose) => { const at = cycle(phase, turns); return (t) => { const p = at(t); return { s: 0.045 * most ** p, o: show(p), r: twist * drive(t) }; }; };
const ngon = (n: number, R: number, inner = 1) => Array.from({ length: inner === 1 ? n : n * 2 }, (_, i) => { const a = (i / (inner === 1 ? n : n * 2)) * TAU - Math.PI / 2, q = i % 2 ? R * inner : R; return `${(q * Math.cos(a)).toFixed(1)},${(q * Math.sin(a)).toFixed(1)}`; }).join(' ');

function build({ plan, clock, D, w, h, C, t, words }: Props): ReactNode {
  const r = stream(`world${plan.id}`), m = D / 2, d = r() < 0.5 ? 1 : -1, soft = (c: string, k = 0.5) => mix(C.bg, c, k), tints = [C.a, C.b, C.c], pick = (i: number) => tints[((i % 3) + 3) % 3];
  const many = (n: number, f: (i: number, k: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i, i / n));
  const full = (key: string, at: (q: number) => Pose, view: string, inner: ReactNode, size = D) => <Fly key={key} clock={clock} at={at} box={[size, size]} x={m} y={m}><Svg width={size} height={size} viewBox={view}>{inner}</Svg></Fly>;
  const font = { fontFamily: t.font.bold, includeFontPadding: false } as const;
  switch (plan.world) {
    // Hyperspace
    case 0: return many(5, (i, k) => full(`${i}`, rush(k, 3.2, d * 40), '-100 -100 200 200', many(26, (j) => { const a = r() * TAU, q = 18 + r() * 70, l = 4 + r() * 16; return <Line key={j} x1={q * Math.cos(a)} y1={q * Math.sin(a)} x2={(q + l) * Math.cos(a)} y2={(q + l) * Math.sin(a)} stroke={j % 4 ? soft(C.a, 0.85) : pick(j)} strokeWidth={0.6 + r() * 1.5} strokeLinecap="round" />; }), D * 0.9));
    // A tunnel of shapes
    case 1: { const n = 3 + Math.floor(r() * 7), star = r() < 0.35, twist = d * (60 + r() * 260), thick = 7 + r() * 9; return many(9, (i, k) => full(`${i}`, (q) => { const p = rush(k, 3.4, twist)(q); return { ...p, r: (p.r ?? 0) + i * 14 * d }; }, '-110 -110 220 220', n > 8 ? <Circle r={96} fill="none" stroke={soft(pick(i), 0.75)} strokeWidth={thick} /> : <Polygon points={ngon(n, 98, star ? 0.62 : 1)} fill="none" stroke={soft(pick(i), 0.75)} strokeWidth={thick} strokeLinejoin="round" />, D * 0.62)); }
    // Sunset over a grid
    case 2: { const cell = 74, fw = Math.max(w, 420) * 3.4, fh = 1100, sun = Math.min(w, h) * 0.66, top = m - h * 0.14; return <>
      <Fly clock={clock} at={(q) => ({ y: 60 - 90 * drive(q), s: 1 + 0.25 * drive(q) })} box={[sun, sun]} x={m} y={top - sun * 0.12}><Svg width={sun} height={sun} viewBox="0 0 100 100"><Circle cx={50} cy={50} r={48} fill={soft(C.b, 0.85)} /><Circle cx={50} cy={38} r={34} fill={soft(C.c, 0.7)} opacity={0.75} />{many(6, (i) => <Rect key={i} x={0} y={50 + i * 8.5} width={100} height={1.6 + i * 1.1} fill={C.bg} />)}</Svg></Fly>
      <View style={{ position: 'absolute', left: 0, top: top + sun * 0.3, width: D, height: D, backgroundColor: soft(C.a, 0.08), overflow: 'hidden' }} />
      <View style={{ position: 'absolute', left: m - fw / 2, top: top + sun * 0.3 - fh * 0.31, width: fw, height: fh, transform: [{ perspective: 420 }, { rotateX: '66deg' }] }}><Fly clock={clock} at={(q) => ({ y: ((drive(q) * 19) % 1) * cell })} box={[fw, fh]} x={fw / 2} y={fh / 2}><Svg width={fw} height={fh}><Path d={many(Math.ceil(fw / cell) + 1, (i) => `M${i * cell} 0V${fh}`).join('') + many(Math.ceil(fh / cell) + 1, (i) => `M0 ${i * cell}H${fw}`).join('')} stroke={C.a} strokeWidth={3} /></Svg></Fly></View>
      {many(26, (i) => <Fixed key={i} box={[3, 3]} x={m + (r() - 0.5) * w} y={m - h * 0.5 + r() * h * 0.36} style={{ borderRadius: 2, backgroundColor: soft(C.ink, 0.6) }} />)}
    </>; }
    // Digits pouring down
    case 3: { const n = Math.max(9, Math.min(20, Math.round(w / 34))), cw = (w * 1.3) / n; return many(n, (i, k) => { const size = 17 + r() * 15, len = 16, tall = len * size * 1.12, go = cycle(r(), 1.2 + r() * 2); return <Fly key={i} clock={clock} at={(q) => { const p = go(q); return { y: -h * 0.62 - tall / 2 + (h * 1.24 + tall) * p, o: 0.9 - 0.2 * Math.sin(p * 9 + i) }; }} box={[cw, tall]} x={m - w * 0.65 + (k + 0.5 / n) * w * 1.3} y={m}><Text allowFontScaling={false} style={{ ...font, fontSize: size, lineHeight: size * 1.12, color: soft(pick(i), 0.62), textAlign: 'center' }}>{many(len, () => Math.floor(r() * 10)).join('\n')}</Text></Fly>; }); }
    // Walls of the sum itself, sliding past each other
    case 4: { const rows = 9, size = Math.min(104, (h * 1.3) / rows), lean = d * (6 + r() * 14), text = `${words}   `.repeat(Math.max(4, Math.ceil(46 / (words.length + 3)))); return <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${lean}deg` }] }]}>{many(rows, (i) => <Fly key={i} clock={clock} at={(q) => ({ x: (i % 2 ? 1 : -1) * (D * 0.42 * drive(q) - D * 0.16) })} box={[D * 2.6, size * 1.16]} x={m} y={m + (i - (rows - 1) / 2) * size * 1.12}><Text numberOfLines={1} allowFontScaling={false} style={{ ...font, fontSize: size, lineHeight: size * 1.16, color: i % 3 === 0 ? soft(pick(i / 3), 0.6) : soft(C.ink, 0.13 + 0.05 * (i % 3)) }}>{text}</Text></Fly>)}</View>; }
    // Comic-book rays
    case 5: { const n = 12 + Math.floor(r() * 10), rays = (k: number, wide: number) => many(k, (i) => { const a = (i / k) * TAU, b = a + (TAU / k) * wide; return `M0 0L${(150 * Math.cos(a)).toFixed(1)} ${(150 * Math.sin(a)).toFixed(1)}L${(150 * Math.cos(b)).toFixed(1)} ${(150 * Math.sin(b)).toFixed(1)}Z`; }).join(''); return <>
      {full('a', (q) => ({ r: d * 150 * drive(q) }), '-100 -100 200 200', <Path d={rays(n, 0.5)} fill={soft(C.a, 0.5)} />)}
      {full('b', (q) => ({ r: -d * 110 * drive(q) }), '-100 -100 200 200', <Path d={rays(Math.round(n / 2), 0.16)} fill={soft(C.b, 0.75)} />)}
      {many(4, (i, k) => full(`r${i}`, rush(k, 2.6), '-100 -100 200 200', <G>{many(18, (j, z) => <Circle key={j} cx={90 * Math.cos(z * TAU)} cy={90 * Math.sin(z * TAU)} r={5} fill={soft(C.c, 0.8)} />)}</G>, D * 0.6))}
    </>; }
    // A black hole
    case 6: { const S = Math.min(w, h) * 1.5; return <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${d * 18}deg` }, { scaleY: 0.5 }] }]}>{many(8, (i, k) => <Fly key={i} clock={clock} at={(q) => ({ r: d * (900 - i * 85) * drive(q), s: 1 + 0.12 * Math.sin(q * 12 + i) })} box={[S, S]} x={m} y={m}><Svg width={S} height={S} viewBox="-100 -100 200 200"><Circle r={26 + k * 72} fill="none" stroke={soft(pick(i), 0.85 - k * 0.45)} strokeWidth={6.5} strokeDasharray={`${18 + r() * 90} ${8 + r() * 40}`} strokeLinecap="round" /></Svg></Fly>)}<Fixed box={[S * 0.24, S * 0.24]} x={m} y={m} style={{ borderRadius: S, backgroundColor: mix(C.bg, '#000000', 0.75) }} /></View>; }
    // A kaleidoscope
    case 7: { const n = 6 + Math.floor(r() * 5) * 2, art = PACKED[t.pack].art, S = Math.min(D * 0.86, Math.min(w, h) * 1.7); return many(5, (i) => full(`${i}`, (q) => ({ r: (i % 2 ? -1 : 1) * d * 200 * drive(q), s: 0.72 + 0.36 * Math.sin(q * 11 + i * 1.4) + i * 0.09 }), '-100 -100 200 200', many(n, (j) => { const a = (j / n) * TAU, q = 15 + i * 18.5, z = (6 + i * 3.6) / 12; return <G key={j} transform={`translate(${(q * Math.cos(a)).toFixed(1)} ${(q * Math.sin(a)).toFixed(1)}) rotate(${((a * 180) / Math.PI + 90).toFixed(0)}) scale(${z.toFixed(2)}) translate(-12 -12)`}>{ART[art[i % art.length]]?.(soft(pick(i), 0.8), soft(pick(i + 1), 0.8), soft(C.ink, 0.6))}</G>; }), S)); }
    // Waves
    case 8: return many(6, (i) => { const wide = D * 1.7, tall = h * 0.75, bumps = 5 + i, amp = 26 + r() * 22; let path = `M0 ${amp}`; for (let k = 0; k <= bumps * 12; k++) path += `L${((k / (bumps * 12)) * wide).toFixed(0)} ${(amp - amp * Math.sin((k / 12) * TAU)).toFixed(1)}`; return <Fly key={i} clock={clock} at={(q) => ({ x: (i % 2 ? 1 : -1) * (D * 0.3 * drive(q) - D * 0.12), y: 16 * Math.sin(q * 13 + i * 1.3) - h * 0.12 * Math.sin(Math.min(1, q / CUE.hit) * 3.14) })} box={[wide, tall]} x={m} y={m - h * 0.26 + i * h * 0.145 + tall / 2 - amp}><Svg width={wide} height={tall}><Path d={`${path}V${tall}H0Z`} fill={soft(pick(i), 0.28 + i * 0.1)} /></Svg></Fly>; });
    // Spirographs
    case 9: return many(4, (i) => full(`${i}`, (q) => ({ r: (i % 2 ? -1 : 1) * d * 170 * drive(q) + i * 30, s: 0.7 + i * 0.22 + 0.2 * Math.sin(q * 8 + i) }), '-100 -100 200 200', <Path d={spiro(0, 0, 92, r)} fill="none" stroke={soft(pick(i), 0.8)} strokeWidth={1.3} />, Math.min(D * 0.8, Math.min(w, h) * 1.5)));
    // Real formulas flying at you
    case 10: { const list = FAMOUS.map((x) => [r(), x] as const).sort((x, y) => x[0] - y[0]).slice(0, 11); return list.map(([, f], i) => { const a = (i / 11) * TAU + r() * 0.4, go = cycle(i / 11, 2.7), far = Math.max(w, h) * 0.62; return <Fly key={i} clock={clock} at={(q) => { const p = go(q), e = p ** 2.4; return { x: Math.cos(a) * far * e * 1.15, y: Math.sin(a) * far * e, s: 0.12 + 2.1 * e, r: (r() * 0 + ((i * 37) % 24) - 12) * (1 - e), o: show(p) }; }} box={[330, 110]} x={m} y={m}><View style={{ flexDirection: 'row' }}><MathView row={toCells(parse(f))} size={30} color={soft(pick(i), 0.85)} /></View></Fly>; }); }
    // Tiles turning over in a wave
    case 11: { const cols = 5, rows = Math.max(4, Math.min(9, Math.round((h / w) * 4.4))), S = Math.max(w / cols, h / rows) * 1.06; return many(cols * rows, (i) => { const x = i % cols, y = Math.floor(i / cols), lag = Math.hypot(x - (cols - 1) / 2, y - (rows - 1) / 2) / 5; return <Fly key={i} clock={clock} at={(q) => { const f = drive(q) * 4.4 - lag; return { s: 0.42 + 0.5 * Math.abs(Math.sin(f * 2.2)), r: 90 * d * f }; }} box={[S, S]} x={m + (x - (cols - 1) / 2) * S} y={m + (y - (rows - 1) / 2) * S} style={{ backgroundColor: soft(pick(x + y * 2), 0.34 + 0.22 * ((x * 7 + y * 3) % 3)), borderRadius: (plan.n % 3) * S * 0.24 }} />; }); }
    // Clockwork
    case 12: return many(6, (i) => { const S = Math.min(w, h) * (0.55 + r() * 0.75), side = i % 2 ? 1 : -1; return <Fly key={i} clock={clock} at={(q) => ({ r: side * (220 + 190 / (S / 300)) * drive(q) })} box={[S, S]} x={m + (r() - 0.5) * w * 1.05} y={m + ((i + 0.5) / 6 - 0.5) * h * 1.05}><Svg width={S} height={S} viewBox="0 0 24 24">{ART.gear(soft(pick(i), 0.42 + 0.1 * (i % 3)), C.bg, soft(pick(i), 0.7))}</Svg></Fly>; });
    // Sound bars
    case 13: { const n = 13, bw = (w * 1.12) / n; return many(n * 2, (i) => { const x = i % n, low = i < n, sp = 9 + r() * 16, o = r() * 6; return <Fly key={i} clock={clock} at={(q) => { const k = 0.25 + 0.75 * Math.abs(Math.sin(drive(q) * sp + o)); return { sy: k, y: (low ? 1 : -1) * h * 0.25 * (1 - k) }; }} box={[bw * 0.74, h * 0.5]} x={m + (x - (n - 1) / 2) * bw} y={m + (low ? 1 : -1) * h * 0.27} style={{ backgroundColor: soft(pick(x), low ? 0.62 : 0.34), borderRadius: bw * 0.3 }} />; }); }
    // Slow, heavy bubbles
    default: return many(11, (i) => { const S = Math.min(w, h) * (0.25 + r() * 0.65), a = r() * TAU, b = r() * TAU, f = 1 + r() * 2; return <Fly key={i} clock={clock} at={(q) => ({ x: Math.sin(drive(q) * f * 5 + a) * w * 0.3, y: Math.cos(drive(q) * f * 4 + b) * h * 0.28, s: 0.8 + 0.4 * Math.sin(drive(q) * 9 + a) })} box={[S, S]} x={m + (r() - 0.5) * w * 0.8} y={m + (r() - 0.5) * h * 0.8} style={{ borderRadius: S, backgroundColor: soft(pick(i), 0.3 + 0.3 * r()), borderWidth: i % 3 ? 0 : 5, borderColor: soft(C.ink, 0.4) }} />; });
  }
}
