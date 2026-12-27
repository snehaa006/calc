/**
 * Draws a row of cells as real math. Heights are worked out here (each piece knows how far it
 * reaches above and below the centre line) and widths are left to flexbox.
 */
import React, { ReactNode, memo, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path as SvgPath } from 'react-native-svg';
import { Cell, Row, isTpl } from './cells';
import type { Path } from './editor';
import { FUNCTIONS } from '../engine/parse';
import { Theme, useInk, useTheme } from '../look/theme';

type Box = { up: number; down: number; el: ReactNode };
type Caret = { path: Path; pos: number };
type Ctx = { t: Theme; color: string; caret: Caret | null; onTap?: (path: Path, pos: number) => void };

const BINARY = '+−×÷=<>≤≥±';
const SHOW: Record<string, string> = { 'Ⓒ': 'C', 'Ⓟ': 'P', 'ᴇ': 'E', '-': '−', '*': '×', '/': '÷', asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹', asinh: 'sinh⁻¹', acosh: 'cosh⁻¹', atanh: 'tanh⁻¹' };

type Props = { row: Row; size?: number; color?: string; caret?: Caret | null; onTap?: (path: Path, pos: number) => void };
export const MathView = memo(function MathView({ row, size = 22, color, caret = null, onTap }: Props) {
  const t = useTheme(), { ink } = useInk();
  const ctx: Ctx = { t, color: color ?? ink, caret, onTap };
  return <>{layoutRow(row, size, [], ctx).el}</>;
});

const samePath = (a: Path, b: Path) => a.length === b.length && a.every(([i, s], k) => i === b[k][0] && s === b[k][1]);

function layoutRow(row: Row, S: number, path: Path, x: Ctx, slot = false): Box {
  const here = x.caret && samePath(x.caret.path, path) ? x.caret.pos : -1;
  const half = S * 0.62;
  if (!row.length && slot) {
    const h = S * 0.86;
    return {
      up: half, down: half,
      el: (
        <View onStartShouldSetResponder={() => !!x.onTap} onResponderRelease={() => x.onTap?.(path, 0)}
          style={{ width: S * 0.62, height: h, marginTop: half - h / 2, marginBottom: half - h / 2, borderRadius: S * 0.12, borderWidth: 1.2, borderStyle: 'dashed', borderColor: x.color, opacity: here === 0 ? 1 : 0.45, alignItems: 'center', justifyContent: 'center' }}>
          {here === 0 && <Blink h={h * 0.75} color={x.t.accent} />}
        </View>
      ),
    };
  }
  const boxes: Box[] = [];
  const pairs = matchBrackets(row);
  for (let i = 0; i < row.length; i++) {
    const c = row[i];
    if (isTpl(c)) boxes.push(template(c, i, S, path, x, boxes[i - 1]));
    else boxes.push(token(c.c, row, i, S, path, x));
  }
  // Brackets grow to hug whatever is between them.
  pairs.forEach(([a, b]) => {
    const inner = boxes.slice(a + 1, b);
    const up = Math.max(half, ...inner.map((q) => q.up)), down = Math.max(half, ...inner.map((q) => q.down));
    if (up + down < S * 1.5) return;
    boxes[a] = tallBracket('(', a, up, down, S, path, x);
    if (b < row.length) boxes[b] = tallBracket(')', b, up, down, S, path, x);
  });
  const up = Math.max(half, ...boxes.map((b) => b.up)), down = Math.max(half, ...boxes.map((b) => b.down));
  const kids: ReactNode[] = [];
  boxes.forEach((b, i) => {
    if (i === here) kids.push(<CaretBar key="caret" top={up - half} h={half * 2} color={x.t.accent} />);
    kids.push(<View key={i} style={{ marginTop: up - b.up }}>{b.el}</View>);
  });
  if (here >= boxes.length) kids.push(<CaretBar key="caret" top={up - half} h={half * 2} color={x.t.accent} />);
  return { up, down, el: <View style={[styles.row, { height: up + down }]}>{kids}</View> };
}

function matchBrackets(row: Row): [number, number][] {
  const out: [number, number][] = [], open: number[] = [];
  row.forEach((c, i) => { if (isTpl(c)) return; if (c.c === '(') open.push(i); else if (c.c === ')' && open.length) out.push([open.pop()!, i]); });
  open.forEach((a) => out.push([a, row.length]));
  return out;
}

const tapper = (x: Ctx, path: Path, i: number, width: number) => (x.onTap ? {
  onStartShouldSetResponder: () => true,
  onResponderRelease: (e: { nativeEvent: { locationX: number } }) => x.onTap!(path, e.nativeEvent.locationX > width / 2 ? i + 1 : i),
} : {});

function token(c: string, row: Row, i: number, S: number, path: Path, x: Ctx): Box {
  const half = S * 0.62;
  const prev = row[i - 1], before = prev && !isTpl(prev) ? prev.c : '';
  const f = x.t.font;
  const variable = /^[a-zA-Zα-ωϕ]$/.test(c) || c === 'π';
  const word = c in FUNCTIONS || c === 'Ans';
  const unary = (c === '−' || c === '+') && (!prev || (!isTpl(prev) && (BINARY.includes(before) || '(,{'.includes(before))));
  const gap = word && c !== 'mod' ? S * 0.1 : c === 'mod' ? S * 0.25 : 'ⒸⓅ'.includes(c) ? S * 0.12 : BINARY.includes(c) && !unary ? S * 0.17 : 0;
  const text = SHOW[c] ?? c;
  const small = 'ⒸⓅᴇ'.includes(c);
  // In an answer like 1,024 the comma groups digits; in something being typed it separates values.
  const next = row[i + 1], thousands = c === ',' && !x.onTap && /\d/.test(before) && !!next && !isTpl(next) && /\d/.test(next.c);
  // A letter the theme's font can't draw borrows the maths font.
  const borrowed = !variable && [...text].some((q) => f.lacks.includes(q) && q !== '−');
  const math = variable && !(f.lacks.includes(c));
  const serif = borrowed || (variable && !math);
  const fontSize = (variable ? S * 1.08 : small ? S * 0.76 : word ? S * 0.92 : S) * (serif ? 1 : variable ? f.mathScale / 1.08 : f.scale);
  const width = text.length * S * 0.58 + gap * 2;
  return {
    up: half, down: half,
    el: (
      <View {...tapper(x, path, i, width)} style={{ height: half * 2, justifyContent: 'center', paddingLeft: word && !prev ? 0 : gap, paddingRight: c === ',' ? (thousands ? 0 : S * 0.22) : word && c !== 'mod' && c !== 'Ans' ? S * 0.04 : gap }}>
        <Text allowFontScaling={false} selectable={false} style={{ color: x.color, fontFamily: serif ? (variable ? 'STIXTwoText_400Regular_Italic' : undefined) : variable ? f.math : f.regular, fontSize, top: AXIS * S - (serif ? (variable ? 0.262 : AXIS) : variable ? f.mathBase : f.base) * fontSize, includeFontPadding: false }}>{f.lacks.includes('−') ? text.replace('−', '–') : text}</Text>
      </View>
    ),
  };
}

function tallBracket(c: '(' | ')', i: number, up: number, down: number, S: number, path: Path, x: Ctx): Box {
  const h = up + down, w = S * 0.36, k = w * 0.82;
  const d = c === '(' ? `M${k} 1Q${w * 0.08} ${h / 2} ${k} ${h - 1}` : `M${w - k} 1Q${w * 0.92} ${h / 2} ${w - k} ${h - 1}`;
  return { up, down, el: <View {...tapper(x, path, i, w)}><Svg width={w} height={h}><SvgPath d={d} stroke={x.color} strokeWidth={Math.max(1.4, S * 0.07)} fill="none" strokeLinecap="round" /></Svg></View> };
}

function template(c: Extract<Cell, { f: string }>, i: number, S: number, path: Path, x: Ctx, base?: Box): Box {
  const slot = (k: number, size: number) => layoutRow(c.s[k], size, [...path, [i, k]], x, true);
  const thick = Math.max(1.3, S * 0.065);
  const pad = S * 0.12;
  switch (c.f) {
    case 'frac': {
      const s = path.length > 1 ? S * 0.8 : S * 0.88;
      const a = slot(0, s), b = slot(1, s);
      return {
        up: a.up + a.down + 1.5, down: b.up + b.down + 1.5,
        el: (
          <View style={{ alignItems: 'center', marginHorizontal: pad * 0.6 }}>
            <View style={{ paddingHorizontal: pad }}>{a.el}</View>
            <View style={{ height: thick, marginVertical: 1.5 - thick / 2, alignSelf: 'stretch', backgroundColor: x.color, borderRadius: 1 }} />
            <View style={{ paddingHorizontal: pad }}>{b.el}</View>
          </View>
        ),
      };
    }
    case 'sup': {
      const a = slot(0, S * 0.68);
      const lift = Math.max(0, (base?.up ?? 0) - S * 0.66) + S * 0.02;
      return { up: lift + a.up + a.down, down: -lift, el: <View style={{ marginLeft: S * 0.03 }}>{a.el}</View> };
    }
    case 'sqrt': case 'root': {
      const a = slot(c.f === 'root' ? 1 : 0, S);
      const index = c.f === 'root' ? slot(0, S * 0.56) : null;
      const up = a.up + 3, h = up + a.down, w = S * 0.62;
      const rise = index ? Math.max(0, index.up + index.down - h * 0.5) : 0;
      return {
        up: up + rise, down: a.down,
        el: (
          <View style={{ flexDirection: 'row', marginTop: rise, marginHorizontal: S * 0.04 }}>
            {index && <View style={{ marginRight: -w * 0.42, height: h, justifyContent: 'flex-start', zIndex: 1 }}><View style={{ marginTop: h * 0.5 - (index.up + index.down) }}>{index.el}</View></View>}
            <Svg width={w} height={h}><SvgPath d={`M${thick} ${h * 0.6}L${w * 0.26} ${h * 0.54}L${w * 0.52} ${h - thick}L${w} ${thick / 2}`} stroke={x.color} strokeWidth={thick} fill="none" strokeLinejoin="round" /></Svg>
            <View style={{ borderTopWidth: thick, borderColor: x.color, height: h, paddingTop: 3 - thick, paddingRight: S * 0.1, paddingLeft: S * 0.04 }}>{a.el}</View>
          </View>
        ),
      };
    }
    case 'abs': {
      const a = slot(0, S);
      const bar = { width: thick, backgroundColor: x.color, height: a.up + a.down - S * 0.12, marginTop: S * 0.06 };
      return { up: a.up, down: a.down, el: <View style={{ flexDirection: 'row', marginHorizontal: S * 0.08 }}><View style={bar} /><View style={{ paddingHorizontal: S * 0.1 }}>{a.el}</View><View style={bar} /></View> };
    }
    case 'logb': {
      const b = slot(0, S * 0.62), a = slot(1, S), up = Math.max(a.up, S * 0.62), drop = S * 0.05;
      const down = Math.max(a.down, drop + b.up + b.down);
      return {
        up, down,
        el: (
          <View style={{ flexDirection: 'row', height: up + down, marginLeft: S * 0.08 }}>
            <View style={{ marginTop: up - S * 0.62 }}><Plain s="log" S={S * 0.92} h={S * 1.24} x={x} /></View>
            <View style={{ marginTop: up + drop }}>{b.el}</View>
            <View style={{ marginTop: up - a.up, flexDirection: 'row' }}><Svg width={S * 0.32} height={a.up + a.down}><SvgPath d={`M${S * 0.26} 2Q${S * 0.04} ${(a.up + a.down) / 2} ${S * 0.26} ${a.up + a.down - 2}`} stroke={x.color} strokeWidth={thick} fill="none" /></Svg>{a.el}<Svg width={S * 0.32} height={a.up + a.down}><SvgPath d={`M${S * 0.06} 2Q${S * 0.28} ${(a.up + a.down) / 2} ${S * 0.06} ${a.up + a.down - 2}`} stroke={x.color} strokeWidth={thick} fill="none" /></Svg></View>
          </View>
        ),
      };
    }
    case 'int': {
      const lo = slot(0, S * 0.6), hi = slot(1, S * 0.6), body = slot(2, S), v = slot(3, S);
      const blank = !c.s[0].length && !c.s[1].length && !x.onTap;
      const up = Math.max(body.up, S * 0.62) + (blank ? S * 0.2 : hi.up + hi.down * 0.5), down = Math.max(body.down, S * 0.62) + (blank ? S * 0.2 : lo.down + lo.up * 0.5), h = up + down, w = S * 0.55;
      const mid = Math.max(up, down);
      return {
        up, down,
        el: (
          <View style={{ flexDirection: 'row', height: h, marginLeft: S * 0.06 }}>
            <Svg width={w} height={h}><SvgPath d={`M${w * 0.95} ${S * 0.22}C${w * 0.75} ${-S * 0.05} ${w * 0.55} ${S * 0.1} ${w * 0.52} ${mid * 0.7}L${w * 0.48} ${h - mid * 0.7}C${w * 0.45} ${h - S * 0.1} ${w * 0.25} ${h + S * 0.05} ${w * 0.05} ${h - S * 0.22}`} stroke={x.color} strokeWidth={thick * 1.15} fill="none" strokeLinecap="round" /></Svg>
            {!blank && <View style={{ justifyContent: 'space-between', height: h, marginRight: S * 0.12 }}><View style={{ marginLeft: S * 0.1 }}>{hi.el}</View><View style={{ marginLeft: -S * 0.12 }}>{lo.el}</View></View>}
            <View style={{ marginTop: up - body.up }}>{body.el}</View>
            <View style={{ marginTop: up - S * 0.62, marginLeft: S * 0.16 }}><Plain s="d" S={S} h={S * 1.24} x={x} /></View>
            <View style={{ marginTop: up - v.up }}>{v.el}</View>
          </View>
        ),
      };
    }
    case 'sum': case 'prod': {
      const k = S * 0.6, v = slot(0, k), lo = slot(1, k), hi = slot(2, k), body = slot(3, S);
      const g = S * 0.66, foot = Math.max(v.up, lo.up), under = foot + Math.max(v.down, lo.down);
      const up = Math.max(g + hi.up + hi.down, body.up), down = Math.max(g + under, body.down);
      const w = S * 1.05, H = g * 2 - 4;
      const d = c.f === 'sum' ? `M${w - 3} ${H * 0.2}L${w - 3} 1.5L3 1.5L${w * 0.52} ${H / 2}L3 ${H - 1.5}L${w - 3} ${H - 1.5}L${w - 3} ${H * 0.8}` : `M2 1.5L${w - 2} 1.5M${w * 0.24} 1.5L${w * 0.24} ${H}M${w * 0.76} 1.5L${w * 0.76} ${H}`;
      return {
        up, down,
        el: (
          <View style={{ flexDirection: 'row', height: up + down, marginHorizontal: S * 0.06 }}>
            <View style={{ alignItems: 'center', marginTop: up - g - hi.up - hi.down }}>
              {hi.el}
              <View style={{ height: g * 2, justifyContent: 'center' }}><Svg width={w} height={H}><SvgPath d={d} stroke={x.color} strokeWidth={thick * 1.15} fill="none" strokeLinejoin="round" /></Svg></View>
              <View style={{ flexDirection: 'row' }}><View style={{ marginTop: foot - v.up }}>{v.el}</View><View style={{ marginTop: foot - k * 0.62 }}><Plain s="=" S={k} h={k * 1.24} x={x} /></View><View style={{ marginTop: foot - lo.up }}>{lo.el}</View></View>
            </View>
            <View style={{ marginTop: up - body.up, marginLeft: S * 0.14 }}>{body.el}</View>
          </View>
        ),
      };
    }
    case 'deriv': {
      const k = S * 0.8, v = slot(0, k), body = slot(1, S), at = slot(2, S * 0.62);
      const showAt = c.s[2].length > 0 || !!x.onTap;
      const up = Math.max(k * 1.24 + 1.5, body.up), down = Math.max(v.up + v.down + 1.5, body.down, showAt ? S * 0.2 + at.up + at.down : 0);
      const h = body.up + body.down;
      const curve = (open: boolean) => <Svg width={S * 0.32} height={h}><SvgPath d={open ? `M${S * 0.26} 2Q${S * 0.04} ${h / 2} ${S * 0.26} ${h - 2}` : `M${S * 0.06} 2Q${S * 0.28} ${h / 2} ${S * 0.06} ${h - 2}`} stroke={x.color} strokeWidth={thick} fill="none" /></Svg>;
      return {
        up, down,
        el: (
          <View style={{ flexDirection: 'row', height: up + down, marginLeft: S * 0.06 }}>
            <View style={{ marginTop: up - k * 1.24 - 1.5, alignItems: 'center' }}>
              <Plain s="d" S={k} h={k * 1.24} x={x} />
              <View style={{ height: thick, marginVertical: 1.5 - thick / 2, alignSelf: 'stretch', backgroundColor: x.color }} />
              <View style={{ flexDirection: 'row' }}><Plain s="d" S={k} h={v.up + v.down} x={x} />{v.el}</View>
            </View>
            <View style={{ marginTop: up - body.up, flexDirection: 'row', marginLeft: S * 0.06 }}>{curve(true)}{body.el}{curve(false)}</View>
            {showAt && <View style={{ flexDirection: 'row', marginTop: up + S * 0.2 }}><View style={{ width: thick, height: at.up + at.down, backgroundColor: x.color, marginRight: 2 }} /><View style={{ marginTop: at.up - S * 0.385 }}><Plain s="=" S={S * 0.62} h={S * 0.77} x={x} /></View>{at.el}</View>}
          </View>
        ),
      };
    }
  }
}

/** Where every font's baseline should sit below the middle of the line, so mixed fonts line up. */
export const AXIS = 0.3425;

const Plain = ({ s, S, h, x }: { s: string; S: number; h: number; x: Ctx }) => (
  <View style={{ height: h, justifyContent: 'center' }}>
    <Text allowFontScaling={false} selectable={false} style={{ color: x.color, fontFamily: s === 'd' ? x.t.font.mathRoman : x.t.font.regular, fontSize: S * (s === 'd' ? x.t.font.mathScale / 1.08 : x.t.font.scale), top: S * (AXIS - (s === 'd' ? x.t.font.mathBase * (x.t.font.mathScale / 1.08) : x.t.font.base * x.t.font.scale)), includeFontPadding: false }}>{s}</Text>
  </View>
);

function Blink({ h, color }: { h: number; color: string }) {
  const [v] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const step = (toValue: number, delay: number) => Animated.timing(v, { toValue, duration: 90, delay, easing: Easing.linear, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(0, 520), step(1, 380)]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View testID="caret" style={{ width: 2, height: h, borderRadius: 1, backgroundColor: color, opacity: v }} />;
}
const CaretBar = ({ top, h, color }: { top: number; h: number; color: string }) => <View style={{ width: 2, marginHorizontal: -1, marginTop: top, height: h, zIndex: 2 }}><Blink h={h} color={color} /></View>;

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'flex-start' } });
