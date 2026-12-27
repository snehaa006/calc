import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as T } from 'react-native-svg';
import { useTheme } from '../theme/theme';
import { formatNumber } from '../engine/format';
import type { Summary } from '../engine/stats';
import { Label } from './ui';

const short = (x: number) => formatNumber(x, 5);

function useWidth() { const [w, setW] = useState(0); return [w, (e: { nativeEvent: { layout: { width: number } } }) => setW(Math.round(e.nativeEvent.layout.width))] as const; }

/** Every value as a dot, stacked where they repeat, above a box plot of the same scale. */
export function Spread({ data, s }: { data: number[]; s: Summary }) {
  const t = useTheme();
  const [w, onLayout] = useWidth();
  const pad = 22, span = s.range || 1, x = (v: number) => pad + ((v - s.min) / span) * (w - 2 * pad);
  const stacks = new Map<number, number>();
  const dots = [...data].sort((a, b) => a - b).map((v) => { const slot = Math.round(x(v) / 11); const n = stacks.get(slot) ?? 0; stacks.set(slot, n + 1); return { v, n }; });
  const tall = Math.max(1, ...stacks.values()), gap = Math.min(11, 88 / tall), base = 14 + Math.min(tall, 9) * 11, boxY = base + 16, H = boxY + 58;
  const ink = t.plots[1];
  const marks = [s.min, s.q1, s.median, s.q3, s.max];
  // Label from the middle out and drop any that would collide.
  const kept: number[] = [];
  [2, 0, 4, 1, 3].forEach((i) => { if (kept.every((k) => Math.abs(x(marks[k]) - x(marks[i])) > 40)) kept.push(i); });
  return (
    <View onLayout={onLayout} accessibilityLabel={`Spread from ${short(s.min)} to ${short(s.max)}, median ${short(s.median)}`}>
      {w > 0 && (
        <Svg width={w} height={H}>
          {dots.map((d, i) => <Circle key={i} cx={x(d.v)} cy={base - d.n * gap} r={4.5} fill={ink} stroke={t.panel} strokeWidth={1.5} />)}
          <Line x1={x(s.min)} x2={x(s.max)} y1={boxY + 13} y2={boxY + 13} stroke={t.ink} strokeWidth={2} />
          <Rect x={x(s.q1)} y={boxY} width={Math.max(2, x(s.q3) - x(s.q1))} height={26} rx={4} fill={t.panel} stroke={t.ink} strokeWidth={2} />
          <Line x1={x(s.median)} x2={x(s.median)} y1={boxY} y2={boxY + 26} stroke={t.accent} strokeWidth={3} />
          {[s.min, s.max].map((v, i) => <Line key={i} x1={x(v)} x2={x(v)} y1={boxY + 6} y2={boxY + 20} stroke={t.ink} strokeWidth={2} />)}
          {kept.map((i) => <T key={i} x={x(marks[i])} y={boxY + 46} fontSize={13} textAnchor="middle" fill={t.ink} fontFamily={t.font.regular}>{short(marks[i])}</T>)}
        </Svg>
      )}
      <Label dim size={13}>Dots are your values. The box holds the middle half, with the median marked.</Label>
    </View>
  );
}

/** Points with the fitted curve through them. Tap a point to read it. */
export function Scatter({ xs, ys, fit }: { xs: number[]; ys: number[]; fit?: (x: number) => number }) {
  const t = useTheme();
  const [w, onLayout] = useWidth();
  const [picked, setPicked] = useState<number | null>(null);
  const H = 210, L = 46, B = 26, top = 14;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), padX = (x1 - x0 || 1) * 0.06, lo = x0 - padX, hi = x1 + padX;
  const curve = fit ? Array.from({ length: 81 }, (_, i) => { const x = lo + ((hi - lo) * i) / 80; return [x, fit(x)]; }).filter(([, y]) => isFinite(y)) : [];
  const y0 = Math.min(...ys), y1 = Math.max(...ys), padY = (y1 - y0 || 1) * 0.1;
  const X = (v: number) => L + ((v - lo) / (hi - lo)) * (w - L - 10), Y = (v: number) => top + (1 - (v - y0 + padY) / (y1 - y0 + 2 * padY)) * (H - top - B);
  const inside = curve.filter(([, y]) => y >= y0 - padY && y <= y1 + padY);
  const near = (px: number, py: number) => { let b = -1, d = 26; xs.forEach((x, i) => { const q = Math.hypot(X(x) - px, Y(ys[i]) - py); if (q < d) { d = q; b = i; } }); setPicked(b < 0 ? null : b); };
  const p = picked !== null && picked < xs.length ? picked : null;
  const label = p !== null ? `(${short(xs[p])}, ${short(ys[p])})` : '';
  return (
    <View onLayout={onLayout} accessibilityLabel={`Scatter of ${xs.length} points`} onStartShouldSetResponder={() => true} onResponderRelease={(e) => near(e.nativeEvent.locationX, e.nativeEvent.locationY)}>
      {w > 0 && (
        <Svg width={w} height={H} pointerEvents="none">
          {[y0, (y0 + y1) / 2, y1].filter((v, i, a) => a.indexOf(v) === i).map((v) => <G key={v}><Line x1={L} x2={w - 10} y1={Y(v)} y2={Y(v)} stroke={t.gridStrong} /><T x={L - 6} y={Y(v) + 4} fontSize={12} textAnchor="end" fill={t.dim} fontFamily={t.font.regular}>{short(Number(v.toPrecision(4)))}</T></G>)}
          {[x0, (x0 + x1) / 2, x1].filter((v, i, a) => a.indexOf(v) === i).map((v) => <T key={v} x={X(v)} y={H - 6} fontSize={12} textAnchor="middle" fill={t.dim} fontFamily={t.font.regular}>{short(Number(v.toPrecision(4)))}</T>)}
          {inside.length > 1 && <Path d={`M${inside.map(([x, y]) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('L')}`} stroke={t.plots[0]} strokeWidth={2} fill="none" />}
          {xs.map((x, i) => <Circle key={i} cx={X(x)} cy={Y(ys[i])} r={p === i ? 7 : 5} fill={t.plots[1]} stroke={t.panel} strokeWidth={2} />)}
          {p !== null && <G><Rect x={Math.min(w - label.length * 8 - 14, Math.max(2, X(xs[p]) - label.length * 4 - 6))} y={Math.max(0, Y(ys[p]) - 36)} width={label.length * 8 + 12} height={24} rx={6} fill={t.ink} /><T x={Math.min(w - label.length * 4 - 8, Math.max(8 + label.length * 4, X(xs[p])))} y={Math.max(0, Y(ys[p]) - 36) + 17} fontSize={13} textAnchor="middle" fill={t.panel} fontFamily={t.font.medium}>{label}</T></G>}
        </Svg>
      )}
    </View>
  );
}

/** Bell curve with the asked-for slice filled in. */
export function Bell({ from, to }: { from: number; to: number }) {
  const t = useTheme();
  const [w, onLayout] = useWidth();
  const H = 110, x = (z: number) => ((z + 4) / 8) * w, y = (z: number) => H - 4 - Math.exp((-z * z) / 2) * (H - 14);
  const line = (a: number, b: number) => Array.from({ length: 81 }, (_, i) => { const z = a + ((b - a) * i) / 80; return `${x(z).toFixed(1)} ${y(z).toFixed(1)}`; }).join('L');
  const a = Math.max(-4, Math.min(4, from)), b = Math.max(-4, Math.min(4, to));
  return (
    <View onLayout={onLayout} accessibilityLabel="Bell curve with the chosen range filled in">
      {w > 0 && <Svg width={w} height={H}>{b > a && <Path d={`M${x(a)} ${H - 4}L${line(a, b)}L${x(b)} ${H - 4}Z`} fill={t.plots[1]} fillOpacity={0.28} />}<Path d={`M${line(-4, 4)}`} stroke={t.plots[1]} strokeWidth={2} fill="none" /><Line x1={0} x2={w} y1={H - 4} y2={H - 4} stroke={t.axis} /></Svg>}
    </View>
  );
}
