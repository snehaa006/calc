/** Pictures that follow along with the steps. Each takes the numbers and how far the working has got. */
import React, { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as T } from 'react-native-svg';
import { columns, digits } from './library';
import { useTheme } from '../look/theme';
import { mix, readable } from '../look/color';

type Props = { args: number[]; step: number; w: number };
const useTints = () => { const t = useTheme(); return { t, ink: t.lcdInk, dim: mix(t.lcd, t.lcdInk, 0.35), faint: t.lcdLine, hot: t.accent, zone: ['#D33B2C', '#2562C4', '#C77700', '#7A3FC4', '#1C8A57'].map((c) => readable(t.lcd, c, 3)) }; };
const label = (t: ReturnType<typeof useTheme>, size: number, bold = false) => ({ fontFamily: bold ? t.font.bold : t.font.regular, fontSize: size * t.font.scale, textAnchor: 'middle' as const });

/** Digit bundles crossed at an angle. Crossings in the same column share a place value. */
export const Sticks = memo(function Sticks({ args: [a, b], step, w }: Props) {
  const { t, ink, dim, zone } = useTints();
  const A = digits(a), B = digits(b), cols = columns(a, b), many = Math.max(...A, ...B, 1);
  const gap = Math.min(11, 44 / many), bundle = Math.max(64, many * gap + 26), n = A.length + B.length - 1;
  const spanU = (A.length - 1) * bundle, spanV = (B.length - 1) * bundle, over = 34 + (many * gap) / 2;
  // u runs along the first number, v along the second; screen x grows with u + v, so places line up in columns.
  const X = (u: number, v: number) => (u + v) * 0.707, Y = (u: number, v: number) => (v - u) * 0.707;
  const minX = X(-over, -over), maxX = X(spanU + over, spanV + over), minY = Y(spanU + over, -over), maxY = Y(-over, spanV + over);
  const k = Math.min(w / (maxX - minX + 20), 1.5), H = (maxY - minY) * k + 44, ox = (w - (maxX - minX) * k) / 2;
  const px = (u: number, v: number) => ox + (X(u, v) - minX) * k, py = (u: number, v: number) => 6 + (Y(u, v) - minY) * k;
  const line = (d: number, i: number, first: boolean) => Array.from({ length: Math.max(1, d) }, (_, j) => { const at = i * bundle + (j - (Math.max(1, d) - 1) / 2) * gap; const [x1, y1, x2, y2] = first ? [px(at, -over), py(at, -over), px(at, spanV + over), py(at, spanV + over)] : [px(-over, at), py(-over, at), px(spanU + over, at), py(spanU + over, at)]; return <Line key={`${first}${i}${j}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={zone[first ? 1 : 0]} strokeWidth={3.2} strokeLinecap="round" strokeDasharray={d ? undefined : '3 7'} opacity={d ? 1 : 0.55} />; });
  const shown = step - 2; // zones counted so far
  return (
    <Svg width={w} height={H}>
      {step >= 0 && A.map((d, i) => line(d, i, true))}
      {step >= 1 && B.map((d, i) => line(d, i, false))}
      {step >= 2 && A.map((x, i) => B.map((y, j) => { const place = A.length - 1 - i + (B.length - 1 - j); if (place > shown) return null; const now = place === shown; return Array.from({ length: x }, (_, p) => Array.from({ length: y }, (_, q) => { const u = i * bundle + (p - (x - 1) / 2) * gap, v = j * bundle + (q - (y - 1) / 2) * gap; return <Circle key={`${i}${j}${p}${q}`} cx={px(u, v)} cy={py(u, v)} r={now ? 4.6 : 3.4} fill={now ? t.accent : ink} stroke={t.lcd} strokeWidth={1} />; })); }))}
      {cols.map((c, place) => { if (place > shown) return null; const s = n - 1 - place, x = ox + (s * bundle * 0.707 - minX) * k; return <G key={place}><T {...label(t, 20, true)} x={x} y={H - 10} fill={place === shown ? t.accent : ink}>{c.sum}</T></G>; })}
      {step < 2 && <T {...label(t, 14)} x={w / 2} y={H - 10} fill={dim}>{step === 0 ? `${a}` : 'Now count the crossings'}</T>}
    </Svg>
  );
});

/** Two rows of digits with the pairs being multiplied joined up. */
export const Cross = memo(function Cross({ args: [a, b], step, w }: Props) {
  const { t, ink, dim, zone } = useTints();
  const L = Math.max(digits(a).length, digits(b).length), A = String(a).padStart(L, ' ').split(''), B = String(b).padStart(L, ' ').split('');
  const cw = Math.min(74, (w - 40) / L), x = (i: number) => w / 2 + (i - (L - 1) / 2) * cw, size = 38, top = 40, bottom = 134;
  return (
    <Svg width={w} height={160}>
      {A.map((p, i) => B.map((q, j) => { if (p === ' ' || q === ' ') return null; const place = L - 1 - i + (L - 1 - j), done = place < step, now = place === step; return now || done ? <Line key={`${i}${j}`} x1={x(i)} y1={top + 14} x2={x(j)} y2={bottom - 34} stroke={now ? zone[(i + j) % 2 ? 0 : 1] : dim} strokeWidth={now ? 5 : 2} opacity={now ? 1 : 0.3} strokeLinecap="round" /> : null; }))}
      {A.map((p, i) => <T key={`a${i}`} {...label(t, size, true)} x={x(i)} y={top} fill={ink}>{p}</T>)}
      {B.map((q, j) => <T key={`b${j}`} {...label(t, size, true)} x={x(j)} y={bottom} fill={ink}>{q}</T>)}
    </Svg>
  );
});

export const Lattice = memo(function Lattice({ args: [a, b], step, w }: Props) {
  const { t, ink, dim, faint } = useTints();
  const A = digits(a), B = digits(b), c = Math.min(58, (w - 70) / A.length, 170 / B.length), W = c * A.length, H = c * B.length, x0 = (w - W) / 2, y0 = 34, now = step - 2;
  return (
    <Svg width={w} height={H + 48}>
      {A.map((d, i) => <T key={i} {...label(t, 22, true)} x={x0 + (i + 0.5) * c} y={24} fill={ink}>{d}</T>)}
      {B.map((d, j) => <T key={j} {...label(t, 22, true)} x={x0 + W + 18} y={y0 + (j + 0.62) * c} fill={ink}>{d}</T>)}
      {A.map((x, i) => B.map((y, j) => { const p = x * y, X = x0 + i * c, Y = y0 + j * c, k = A.length - 1 - i + (B.length - 1 - j), one = k === now, ten = k + 1 === now; return (
        <G key={`${i}${j}`}><Rect x={X} y={Y} width={c} height={c} fill="none" stroke={dim} strokeWidth={1.6} />{(one || ten) && <Polygon points={one ? `${X + c},${Y} ${X + c},${Y + c} ${X},${Y + c}` : `${X},${Y} ${X + c},${Y} ${X},${Y + c}`} fill={t.accent} opacity={0.28} />}<Line x1={X + c} y1={Y} x2={X - (j === B.length - 1 ? 14 : 0)} y2={Y + c + (j === B.length - 1 ? 14 : 0)} stroke={step >= 1 ? dim : faint} strokeWidth={1.2} />
          {step >= 1 && <><T {...label(t, c * 0.32)} x={X + c * 0.28} y={Y + c * 0.4} fill={ink}>{Math.floor(p / 10)}</T><T {...label(t, c * 0.32)} x={X + c * 0.72} y={Y + c * 0.84} fill={ink}>{p % 10}</T></>}</G>
      ); }))}
    </Svg>
  );
});

/** A pair of cartoon hands. `up` is how far each finger stands, from the thumb outwards. */
function Hand({ x, flip, up, marks, hot, size = 1 }: { x: number; flip: boolean; up: number[]; marks: (string | null)[]; hot: number[]; size?: number }) {
  const { t, ink } = useTints();
  const skin = mix(t.lcd, t.keys.op.face, 0.55), line = ink, s = flip ? -1 : 1;
  const at = [{ x: -44, y: 74, h: 34, r: -42 }, { x: -25, y: 44, h: 50, r: -7 }, { x: -7, y: 40, h: 56, r: -1 }, { x: 11, y: 43, h: 51, r: 5 }, { x: 28, y: 52, h: 38, r: 13 }];
  return (
    <G transform={`translate(${x} ${36 * size}) scale(${s * size} ${size})`}>
      {at.map((f, i) => { const h = 26 + (f.h - 12) * up[i]; return <G key={i} transform={`translate(${f.x} ${f.y}) rotate(${f.r})`}><Rect x={-7.5} y={-h + 20} width={15} height={h + 6} rx={7.5} fill={hot.includes(i) ? t.accent : skin} stroke={line} strokeWidth={2.2} /></G>; })}
      <Path d="M-34 62Q-34 46 -20 46H26Q38 48 37 64L34 96Q32 112 18 112H-14Q-28 112 -32 98z" fill={skin} stroke={line} strokeWidth={2.2} />
      {at.map((f, i) => marks[i] && <G key={`m${i}`} transform={`translate(${f.x + Math.sin((f.r * Math.PI) / 180) * (f.h * up[i] + 12)} ${f.y - Math.cos((f.r * Math.PI) / 180) * Math.max(16, f.h * up[i] + 2)}) scale(${s} 1)`}><T {...label(t, 14, true)} y={i ? 0 : 4} fill={hot.includes(i) ? t.accent : ink}>{marks[i]}</T></G>)}
    </G>
  );
}
const Hands = ({ w, left, right, caption }: { w: number; left: Omit<React.ComponentProps<typeof Hand>, 'x' | 'flip'>; right?: Omit<React.ComponentProps<typeof Hand>, 'x' | 'flip'>; caption?: string }) => {
  const { t, ink } = useTints(), k = Math.min(1.25, w / 270);
  return <Svg width={w} height={160 * k + (caption ? 26 : 6)}>{right ? <><Hand x={w / 2 - 62 * k} flip {...left} size={k} /><Hand x={w / 2 + 62 * k} flip={false} {...right} size={k} /></> : <Hand x={w / 2} flip={false} {...left} size={k * 1.1} />}{caption ? <T {...label(t, 17, true)} x={w / 2} y={160 * k + 16} fill={ink}>{caption}</T> : null}</Svg>;
};

/** Thumbs meet in the middle, so fingers 1 to 10 run left to right. */
export const Nine = memo(function Nine({ args: [n], step, w }: Props) {
  const fold = step >= 1 ? n : 0, L = [5, 4, 3, 2, 1], R = [6, 7, 8, 9, 10], mk = (ids: number[]) => ({ up: ids.map((i) => (i === fold ? 0 : 1)), marks: ids.map((i) => (step >= 2 ? (i < n ? '10' : i > n ? '1' : '') : String(i))), hot: ids.flatMap((i, k) => (i === fold ? [k] : [])) });
  return <Hands w={w} left={mk(L)} right={mk(R)} caption={step >= 2 ? `${n - 1} tens and ${10 - n} ones` : undefined} />;
});
export const Fists = memo(function Fists({ args: [a, b], step, w }: Props) {
  const mk = (n: number) => { const up = step >= 1 ? n - 5 : 0; return { up: [0, 1, 2, 3, 4].map((i) => (i < up ? 1 : 0)), marks: [0, 1, 2, 3, 4].map((i) => (step >= 2 && i < up ? '10' : null)), hot: step >= 3 ? [0, 1, 2, 3, 4].filter((i) => i >= up) : [] }; };
  return <Hands w={w} left={mk(a)} right={mk(b)} caption={step >= 3 ? `${10 * (a + b - 10)} + ${10 - a} × ${10 - b}` : step >= 1 ? `${a}  and  ${b}` : '5 and 5'} />;
});
export const TrigHand = memo(function TrigHand({ args: [a], step, w }: Props) {
  // One left hand, palm towards you: thumb 90°, little finger 0°.
  const i = [90, 60, 45, 30, 0].indexOf(a), fold = step >= 1 ? i : -1, below = (k: number) => k > i, above = (k: number) => k < i;
  return <Hands w={w} left={{ up: [0, 1, 2, 3, 4].map((k) => (k === fold ? 0 : 1)), marks: ['90°', '60°', '45°', '30°', '0°'], hot: step === 2 ? [0, 1, 2, 3, 4].filter(below) : step === 3 ? [0, 1, 2, 3, 4].filter(above) : fold >= 0 ? [fold] : [] }} caption={step === 2 ? `sin: ${4 - i} below the fold` : step === 3 ? `cos: ${i} above the fold` : undefined} />;
});
export const CountHands = memo(function CountHands({ args: [n], step, w }: Props) {
  const mk = (d: number, k: number, on: boolean) => { const down = on ? [d >= 5, ...[1, 2, 3, 4].map((i) => i <= d % 5)] : [false, false, false, false, false]; return { up: [0.75, 0.75, 0.75, 0.75, 0.75], marks: down.map((x, i) => (x ? String((i ? 1 : 5) * k) : null)), hot: down.flatMap((x, i) => (x ? [i] : [])) }; };
  return <Hands w={w} left={mk(Math.floor(n / 10), 10, step >= 2)} right={mk(n % 10, 1, step >= 1)} caption={step >= 2 ? `Pressed fingers make ${n}` : undefined} />;
});

export const Bones = memo(function Bones({ args: [n, m], step, w }: Props) {
  const { t, ink, dim } = useTints();
  const D = digits(n), c = Math.min(46, (w - 20) / (D.length + 1)), h = 25, x0 = (w - c * (D.length + 1)) / 2, now = step - 2, wood = mix(t.lcd, t.keys.op.face, 0.4);
  return (
    <Svg width={w} height={h * 9 + 8}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((r) => { const y = 4 + (r - 1) * h, on = r === m && step >= 1; return (
        <G key={r}>
          {on && <Rect x={x0 - 3} y={y} width={c * (D.length + 1) + 6} height={h} fill={t.accent} opacity={0.2} />}
          <T {...label(t, 14, true)} x={x0 + c / 2} y={y + 18} fill={on ? t.accent : ink}>{r}</T>
          {D.map((d, i) => { const X = x0 + (i + 1) * c, p = d * r, k = D.length - 1 - i, one = on && k === now, ten = on && k + 1 === now; return <G key={i}><Rect x={X + 1} y={y} width={c - 2} height={h} fill={wood} fillOpacity={0.5} stroke={dim} strokeWidth={1} />{r > 1 && <Line x1={X + c - 1} y1={y} x2={X + 1} y2={y + h} stroke={dim} strokeWidth={1} />}{(one || ten) && <Circle cx={X + (one ? c * 0.7 : c * 0.3)} cy={y + (one ? h * 0.68 : h * 0.34)} r={8.5} fill={t.accent} opacity={0.4} />}{r === 1 ? <T {...label(t, 16, true)} x={X + c / 2} y={y + 18} fill={ink}>{d}</T> : <><T {...label(t, 11.5)} x={X + c * 0.3} y={y + 12.5} fill={ink}>{Math.floor(p / 10)}</T><T {...label(t, 11.5)} x={X + c * 0.7} y={y + 21} fill={ink}>{p % 10}</T></>}</G>; })}
        </G>
      ); })}
    </Svg>
  );
});

/** Row m of each rod: line c shows (m·d + c) mod 10, and its arrow points at the carry. */
export const Genaille = memo(function Genaille({ args: [n, m], step, w }: Props) {
  const { t, ink, dim } = useTints();
  const D = digits(n), c = Math.min(62, (w - 12) / (D.length + 1)), h = Math.min(26, 200 / m), x0 = (w - c * (D.length + 1)) / 2, H = m * h, path: number[] = [];
  let carry = 0;
  for (let i = D.length - 1; i >= 0; i--) { path.unshift(carry); carry = Math.floor((D[i] * m + carry) / 10); }
  const lead = carry, seen = step - 2; // rods read so far, from the right
  return (
    <Svg width={w} height={H + 40}>
      {[-1, ...D.keys()].map((i) => { const X = x0 + (i + 1) * c, d = i < 0 ? 0 : D[i], fromRight = D.length - 1 - i, read = i < 0 ? step >= D.length + 2 : fromRight <= seen; return (
        <G key={i}>
          <Rect x={X + 2} y={28} width={c - 4} height={H + 4} rx={4} fill={mix(t.lcd, t.keys.op.face, 0.3)} stroke={dim} strokeWidth={1.2} />
          <T {...label(t, 17, true)} x={X + c / 2} y={20} fill={i < 0 ? dim : ink}>{i < 0 ? '' : d}</T>
          {Array.from({ length: m }, (_, k) => { const v = d * m + k, y = 30 + (k + 0.5) * h, on = read && (i < 0 ? k === lead && lead > 0 : k === path[i]), to = Math.floor(v / 10); return (
            <G key={k}>{i >= 0 && <Line x1={X + c * 0.52} y1={y} x2={X + 5} y2={30 + (to + 0.5) * h} stroke={on ? t.accent : dim} strokeWidth={on ? 3 : 1} opacity={on ? 1 : 0.4} />}{on && <Circle cx={X + c * 0.72} cy={y} r={Math.min(11, h * 0.52)} fill={t.accent} />}<T {...label(t, Math.min(14, h * 0.62), on)} x={X + c * 0.72} y={y + 5} fill={on ? readable(t.accent) : ink}>{i < 0 ? k : v % 10}</T></G>
          ); })}
        </G>
      ); })}
    </Svg>
  );
});

export const Rods = memo(function Rods({ args: [n], w }: Props) {
  const { t, ink, dim } = useTints();
  const D = digits(n), c = Math.min(64, (w - 10) / D.length), x0 = (w - c * D.length) / 2, L = 44;
  return (
    <Svg width={w} height={112}>
      {D.map((d, i) => { const upright = (D.length - 1 - i) % 2 === 0, cx = x0 + (i + 0.5) * c, cy = 42, five = d > 5, k = five ? d - 5 : d, gap = 7.5, red = readable(t.lcd, '#C62F2F', 3); const s = (x1: number, y1: number, x2: number, y2: number, key: string) => <Line key={key} x1={x1} y1={y1} x2={x2} y2={y2} stroke={red} strokeWidth={4.6} strokeLinecap="round" />; const body = Array.from({ length: k }, (_, j) => { const o = (j - (k - 1) / 2) * gap; return upright ? s(cx + o, cy - L / 2 + (five ? 9 : 0), cx + o, cy + L / 2, `${j}`) : s(cx - L / 2, cy + o + (five ? 5 : 0), cx + L / 2, cy + o + (five ? 5 : 0), `${j}`); });
        return <G key={i}><Rect x={x0 + i * c + 2} y={8} width={c - 4} height={70} fill="none" stroke={dim} strokeWidth={1} strokeDasharray="3 5" />{body}{five && (upright ? s(cx - L / 2 + 4, cy - L / 2 + 3, cx + L / 2 - 4, cy - L / 2 + 3, 'f') : s(cx, cy - L / 2 - 2, cx, cy - ((k - 1) / 2) * gap + 1, 'f'))}<T {...label(t, 16)} x={cx} y={102} fill={ink}>{d}</T></G>; })}
    </Svg>
  );
});

/** Drag the top scale. The hairline reads C against D. */
export function SlideRule({ args: [a, b], step, w }: Props) {
  const { t, ink, dim } = useTints();
  const pad = 20, len = w - 2 * pad, pos = (v: number) => Math.log10(v) * len, over = a * b >= 10, set = pos(a) - (over ? len : 0);
  const [slide] = useState(() => new Animated.Value(0));
  const [now, setNow] = useState(0), live = useRef(0), grab = useRef(0);
  useEffect(() => { const id = slide.addListener(({ value }) => { live.current = value; setNow(value); }); return () => slide.removeListener(id); }, [slide]);
  useEffect(() => { Animated.timing(slide, { toValue: step >= 1 ? set : 0, duration: 700, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(); }, [slide, step, set]);
  const ticks: { v: number; h: number; big: boolean }[] = [];
  for (let v = 1; v < 10; v += v < 2 ? 0.1 : v < 5 ? 0.2 : 0.5) { const r = Math.round(v * 100) / 100, big = Number.isInteger(r); ticks.push({ v: r, h: big ? 17 : r % 0.5 === 0 ? 12 : 7, big }); }
  ticks.push({ v: 10, h: 17, big: true });
  const hair = step >= 2 ? pad + set + pos(b) : null, body = mix(t.lcd, t.keys.num.face, 0.6), face = readable(body);
  const scale = (y: number, down: boolean, off: number, name: string) => <G><T {...label(t, 14, true)} x={pad + off - 11} y={y + (down ? 21 : -9)} fill={face}>{name}</T>{ticks.map((k) => <G key={k.v}><Line x1={pad + off + pos(k.v)} x2={pad + off + pos(k.v)} y1={y} y2={y + (down ? k.h : -k.h)} stroke={face} strokeWidth={k.big ? 1.6 : 0.9} />{k.big && <T {...label(t, 12.5, true)} x={pad + off + pos(k.v)} y={down ? y + 31 : y - 21} fill={face}>{k.v === 10 ? '10' : k.v}</T>}</G>)}</G>;
  const read = 10 ** (now / len), first = Number((read < 1 ? read * 10 : read).toPrecision(3));
  return (
    <View accessibilityLabel="Slide rule. Drag to move the top scale" onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => { slide.stopAnimation(); grab.current = e.nativeEvent.pageX - live.current; }} onResponderMove={(e) => slide.setValue(Math.max(-len, Math.min(len, e.nativeEvent.pageX - grab.current)))} style={{ overflow: 'hidden' }}>
      <Svg width={w} height={132} pointerEvents="none">
        <Rect x={3} y={62} width={w - 6} height={42} rx={5} fill={body} stroke={dim} strokeWidth={1.2} /><Rect x={3 + now} y={20} width={w - 6} height={42} rx={5} fill={mix(body, t.keys.op.face, 0.35)} stroke={dim} strokeWidth={1.2} />
        {scale(62, false, now, 'C')}{scale(62, true, 0, 'D')}
        {hair !== null && <><Line x1={hair} x2={hair} y1={14} y2={110} stroke={t.accent} strokeWidth={2.4} /><Circle cx={hair} cy={14} r={4} fill={t.accent} /></>}
        <T {...label(t, 13)} x={w / 2} y={126} fill={ink}>{`Everything on D is now ${first} × what’s above it on C`}</T>
      </Svg>
    </View>
  );
}

export function Drawing({ kind, ...p }: Props & { kind: string }) {
  switch (kind) {
    case 'sticks': return <Sticks {...p} />; case 'cross': return <Cross {...p} />; case 'lattice': return <Lattice {...p} />; case 'nine': return <Nine {...p} />; case 'fists': return <Fists {...p} />; case 'trig': return <TrigHand {...p} />;
    case 'count': return <CountHands {...p} />; case 'bones': return <Bones {...p} />; case 'genaille': return <Genaille {...p} />; case 'rods': return <Rods {...p} />; case 'slide': return <SlideRule {...p} />;
    default: return null;
  }
}
