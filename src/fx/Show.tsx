/** The performance on the display between = and the answer. Tapping or typing skips it. */
import React, { ReactNode, memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { native } from './bus';
import { sample } from './bursts';
import { anyMove, play, useChannels } from './moves';
import { BURSTS_MADE, dealer, makeBurst } from './forge';
import { dealStore, take } from '../state/deal';
import { Piece } from './bursts';
import { FAMOUS, identities } from './identities';
import { CAPTIONS, ShowKind } from './shows';
import { MathView } from '../math/MathView';
import { Row, fit, toCells, toText } from '../math/cells';
import { parse } from '../engine/parse';
import { PACKED, Sprite } from '../look/sprites';
import { stream } from '../look/genes';
import { useTheme } from '../look/theme';
import { DisplayTrim } from '../look/Backdrop';
import type { Entry } from '../state/calc';

type Props = { entry: Entry; kind: string; seed: number; value: number | null; w: number; h: number; onDone: () => void };
const LENGTH: Record<ShowKind, number> = { overthink: 2350, working: 2300, reels: 1750, storm: 1650, board: 2100, rain: 1800, swarm: 1900, guess: 1900 };

export const Show = memo(function Show({ entry, kind, seed, value, w, h, onDone }: Props) {
  const t = useTheme();
  const act = (kind in LENGTH ? kind : 'storm') as ShowKind;
  const [captions] = useState(() => { const r = stream(seed + 5), a = Math.floor(r() * CAPTIONS.length), b = 1 + Math.floor(r() * (CAPTIONS.length - 1)); return [CAPTIONS[a], CAPTIONS[(a + b) % CAPTIONS.length]]; });
  const [half, setHalf] = useState(0);
  const [bar] = useState(() => new Animated.Value(0));
  const end = useRef(onDone);
  useEffect(() => { end.current = onDone; });
  useEffect(() => {
    const ms = LENGTH[act], r = stream(seed + 9), step = (to: number, k: number) => Animated.timing(bar, { toValue: to, duration: ms * k, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    // The bar loses its nerve partway, as they do.
    const run = Animated.sequence([step(0.35 + r() * 0.3, 0.3), step(0.2 + r() * 0.2, 0.2), step(0.93, 0.35), step(1, 0.1)]);
    run.start();
    const a = setTimeout(() => setHalf(1), ms * 0.5), b = setTimeout(() => end.current(), ms);
    return () => { run.stop(); clearTimeout(a); clearTimeout(b); };
  }, [act, bar, seed]);
  return (
    <Pressable testID={`show-${act}`} accessibilityLabel="Skip to the answer" onPress={onDone} style={[StyleSheet.absoluteFill, { backgroundColor: t.lcd, overflow: 'hidden' }]}>
      <DisplayTrim t={t} w={w} h={h} />
      <View style={{ flex: 1 }}>
        {act === 'overthink' ? <Overthink v={value ?? 0} seed={seed} entry={entry} /> : act === 'working' ? <Working entry={entry} seed={seed} h={h} /> : act === 'reels' ? <Reels entry={entry} seed={seed} />
          : act === 'board' ? <Board seed={seed} w={w} h={h} /> : act === 'rain' ? <Rain seed={seed} w={w} h={h} /> : act === 'swarm' ? <Swarm seed={seed} w={w} h={h} /> : act === 'guess' ? <Guess v={value ?? 0} seed={seed} /> : <Storm seed={seed} w={w} h={h} />}
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 6 }}>
        <Text style={{ color: t.lcdInk, fontFamily: t.font.medium, fontSize: 14 * t.font.scale }}>{captions[half]}…</Text>
        <View style={{ height: 6, borderRadius: t.shape === 'pixel' ? 0 : 3, backgroundColor: t.lcdLine, overflow: 'hidden' }}><Animated.View style={{ height: 6, width: '100%', backgroundColor: t.accent, transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }] }} /></View>
      </View>
    </Pressable>
  );
});

/** Enters with a different move each time it is used. */
export function Enter({ children, seed }: { children: ReactNode; seed: number }) {
  const ch = useChannels();
  useEffect(() => { ch.reset(); play(ch, anyMove(stream(seed))).start(); }, [ch, seed]);
  return <Animated.View style={ch.style}>{children}</Animated.View>;
}

const middle = { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const };

/** "d = 5" already has its equals sign. */
const answer = (r: Row): Row => { const second = r[1]; return second && 'c' in second && second.c === '=' ? r.slice(2) : r; };

/** 4 = √16 = ∫₀⁴ 1 dx = log 10⁴ = … = 4 */
function Overthink({ v, seed, entry }: { v: number; seed: number; entry: Entry }) {
  const t = useTheme();
  const [rows] = useState<Row[]>(() => [...identities(v, stream(seed)).slice(0, 4).map(toCells), answer(entry.lines[0])]);
  const [i, setI] = useState(0);
  useEffect(() => { const tick = setInterval(() => setI((n) => Math.min(rows.length - 1, n + 1)), 440); return () => clearInterval(tick); }, [rows]);
  return (
    <View style={middle}>
      {i > 0 && <View style={{ position: 'absolute', top: '10%', opacity: 0.4 }}><MathView row={rows[i - 1]} size={19} color={t.lcdInk} /></View>}
      <Enter key={i} seed={seed + i}><View style={{ flexDirection: 'row', alignItems: 'center' }}><MathView row={[{ c: '=' }, ...rows[i]]} size={fit(rows[i], 40, 22, 290)} color={t.lcdInk} /></View></Enter>
    </View>
  );
}

/** The real steps, slammed down one after another. */
function Working({ entry, seed, h }: { entry: Entry; seed: number; h: number }) {
  const t = useTheme();
  const rows = entry.steps.filter((s) => s.row).map((s) => s.row!).slice(0, 7);
  const [n, setN] = useState(1);
  useEffect(() => { const tick = setInterval(() => setN((x) => Math.min(rows.length, x + 1)), 2000 / rows.length); return () => clearInterval(tick); }, [rows.length]);
  const room = Math.max(2, Math.floor((h - 60) / 52)), from = Math.max(0, n - room);
  return <View style={{ flex: 1, justifyContent: 'center', gap: 8, paddingHorizontal: 16 }}>{rows.slice(from, n).map((r, k) => { const last = from + k === n - 1; return <View key={from + k} style={{ opacity: last ? 1 : 0.5 }}><Slide seed={seed + from + k}><MathView row={r} size={fit(r, last ? 30 : 22, 15, 300)} color={t.lcdInk} /></Slide></View>; })}</View>;
}
function Slide({ children, seed }: { children: ReactNode; seed: number }) {
  const [x] = useState(() => new Animated.Value(stream(seed)() < 0.5 ? -340 : 340));
  useEffect(() => { Animated.spring(x, { toValue: 0, friction: 7, tension: 110, useNativeDriver: native }).start(); }, [x]);
  return <Animated.View style={{ transform: [{ translateX: x }] }}>{children}</Animated.View>;
}

/** Digits spin like a fruit machine and lock in from the left. */
function Reels({ entry, seed }: { entry: Entry; seed: number }) {
  const t = useTheme();
  const text = toText(entry.lines[0]), size = Math.min(52, 330 / Math.max(5, text.length) / 0.6);
  return <View style={[middle, { flexDirection: 'row' }]}>{[...text].map((c, i) => (/\d/.test(c) ? <Reel key={i} digit={Number(c)} i={i} n={text.length} size={size} seed={seed + i} /> : <Text key={i} allowFontScaling={false} style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: size * t.font.scale }}>{c}</Text>))}</View>;
}
function Reel({ digit, i, n, size, seed }: { digit: number; i: number; n: number; size: number; seed: number }) {
  const t = useTheme();
  const cell = Math.round(size * 1.35), [strip] = useState(() => { const r = stream(seed); return [...Array.from({ length: 13 }, () => Math.floor(r() * 10)), digit]; });
  const [y] = useState(() => new Animated.Value(0));
  useEffect(() => { Animated.timing(y, { toValue: -(strip.length - 1) * cell, duration: 650 + (800 * (i + 1)) / n, easing: Easing.out(Easing.back(0.8)), useNativeDriver: native }).start(); }, [cell, i, n, strip.length, y]);
  return <View style={{ height: cell, width: size * 0.74, marginHorizontal: 1, overflow: 'hidden', backgroundColor: t.lcdLine, borderRadius: t.shape === 'pixel' ? 0 : 5 }}><Animated.View style={{ transform: [{ translateY: y }] }}>{strip.map((d, k) => <View key={k} style={{ height: cell, alignItems: 'center', justifyContent: 'center' }}><Text allowFontScaling={false} style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: size * t.font.scale }}>{d}</Text></View>)}</Animated.View></View>;
}

/** A made-to-order cloud of digits and drawings that never gathers the same way twice. */
function Swarm({ seed, w, h }: { seed: number; w: number; h: number }) {
  const t = useTheme();
  const [parts] = useState(() => {
    const r = stream(seed), n = dealer(BURSTS_MADE, dealStore.get().salt + 3)(take('swarm')), R = Math.min(w * 0.36, h * 0.3);
    return makeBurst(n, { count: 24, R, ms: 1800 }).pieces({ x: w / 2, y: Math.max(R * 0.9, h * 0.4), w: 40, W: w, H: h, r }).map((p) => ({ p, k: sample(p), size: Math.max(16, p.size), g: null, art: p.pick }));
  });
  const art = PACKED[t.pack].art, dot = (p: Piece) => <View style={{ width: p.size, height: p.size, borderRadius: p.draw === 'chip' ? 2 : p.size, borderWidth: p.draw === 'ring' ? 3 : 0, borderColor: t.accent, backgroundColor: p.draw === 'ring' ? undefined : p.tint % 3 ? t.accent : t.lcdInk }} />;
  return <Flight parts={parts} ms={1800} draw={({ p, size }) => (p!.draw === 'art' ? <Sprite name={art[p!.pick % art.length]} size={size} a={t.accent} b={t.lcdInk} ink={t.outline} /> : p!.draw === 'digit' ? <Glyph s={String(p!.pick % 10)} size={size} /> : p!.draw === 'label' ? <Glyph s={GLYPHS[p!.pick % GLYPHS.length]} size={size} /> : dot(p!))} />;
}

/** Confident wrong answers, crossed out one by one. */
function Guess({ v, seed }: { v: number; seed: number }) {
  const t = useTheme();
  const [tries] = useState(() => { const r = stream(seed), near = [v + (r() < 0.5 ? 1 : -1), v * 10, v + Math.round((r() - 0.5) * 40), -v, v / 2, Math.round(v) + 0.5, 42, 7, 0].filter((x, i, a) => Math.abs(x - v) > 1e-9 && a.indexOf(x) === i); return Array.from({ length: 4 }, () => near.splice(Math.floor(r() * near.length), 1)[0]).map((x) => String(Number(x.toPrecision(6))).replace('-', '−')); });
  const [i, setI] = useState(0);
  useEffect(() => { const tick = setInterval(() => setI((n) => Math.min(tries.length, n + 1)), 420); return () => clearInterval(tick); }, [tries]);
  return (
    <View style={[middle, { gap: 4 }]}>
      {tries.slice(0, i + 1).map((x, k) => <Enter key={k} seed={seed + k}><View style={{ opacity: k < i ? 0.5 : 1 }}><Text allowFontScaling={false} style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: (k < i ? 19 : 36) * t.font.scale }}>{k < i ? x : `${x}?`}</Text>{k < i && <View style={{ position: 'absolute', left: -6, right: -6, top: '48%', height: 3, borderRadius: 2, backgroundColor: t.accent, transform: [{ rotate: '-5deg' }] }} />}</View></Enter>)}
    </View>
  );
}

/** Symbols fall into the middle of the display and vanish. */
const GLYPHS = '0123456789+−×÷=π√∞ΣΔ%()'.split('');
function Storm({ seed, w, h }: { seed: number; w: number; h: number }) {
  const t = useTheme();
  const [parts] = useState(() => { const r = stream(seed), dir = r() < 0.5 ? -1 : 1; return Array.from({ length: 30 }, (_, i) => { const a = r() * 6.28, R = w * (0.35 + r() * 0.35), wait = r() * 0.4; return { g: r() < 0.22 ? null : GLYPHS[Math.floor(r() * GLYPHS.length)], size: 18 + r() * 26, art: i, k: sample({ draw: 'art', size: 1, pick: 0, tint: 0, path: (q) => { const e = Math.max(0, q - wait) / (1 - wait), out = 1 - e ** 2.2; return { x: w / 2 + Math.cos(a + dir * e * 7) * R * out, y: h * 0.4 + Math.sin(a + dir * e * 7) * R * 0.62 * out, r: e * 500 * dir, s: 0.15 + out, o: Math.min(1, e * 6) * (e > 0.96 ? 0 : 1) }; } }) }; }); });
  return <Flight parts={parts} ms={1500} draw={(p) => (p.g ? <Glyph s={p.g} size={p.size} /> : <Sprite name={PACKED[t.pack].art[p.art % PACKED[t.pack].art.length]} size={p.size} a={t.accent} b={t.lcdInk} ink={t.outline} />)} />;
}
function Rain({ seed, w, h }: { seed: number; w: number; h: number }) {
  const [parts] = useState(() => { const r = stream(seed), cols = 11; return Array.from({ length: 44 }, (_, i) => { const x = ((i % cols) + 0.5) * (w / cols), wait = r() * 0.55, size = 17 + r() * 13; return { g: GLYPHS[Math.floor(r() * 16)], size, art: i, k: sample({ draw: 'art', size: 1, pick: 0, tint: 0, path: (q) => { const e = Math.max(0, q - wait) / 0.45; return { x, y: -30 + (h + 30) * e, s: 1, o: e > 0 && e < 1 ? 1 - e * 0.55 : 0 }; } }) }; }); });
  return <Flight parts={parts} ms={1750} draw={(p) => <Glyph s={p.g!} size={p.size} />} />;
}
type Part = { g: string | null; size: number; art: number; k: ReturnType<typeof sample>; p?: Piece };
function Flight({ parts, ms, draw }: { parts: Part[]; ms: number; draw: (p: Part) => ReactNode }) {
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => { const a = Animated.timing(clock, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: native }); a.start(); return () => a.stop(); }, [clock, ms]);
  const on = (at: number[], out: number[] | string[]) => clock.interpolate({ inputRange: at, outputRange: out as number[] });
  return <>{parts.map((p, i) => <Animated.View key={i} style={{ position: 'absolute', left: -p.size / 2, top: -p.size / 2, opacity: on(p.k.at, p.k.o), transform: [{ translateX: on(p.k.at, p.k.x) }, { translateY: on(p.k.at, p.k.y) }, { rotate: on(p.k.at, p.k.r) }, { scale: on(p.k.at, p.k.s) }] }}>{draw(p)}</Animated.View>)}</>;
}
function Glyph({ s, size }: { s: string; size: number }) {
  const t = useTheme(), odd = t.font.lacks.includes(s);
  return <Text allowFontScaling={false} style={{ color: t.lcdInk, fontFamily: odd ? undefined : t.font.bold, fontSize: size * (odd ? 1 : t.font.scale) }}>{s}</Text>;
}

/** Famous formulas scrawled all over the display until there's no room left. */
function Board({ seed, w, h }: { seed: number; w: number; h: number }) {
  const t = useTheme();
  const [items] = useState(() => { const r = stream(seed), pool = [...FAMOUS]; return Array.from({ length: 10 }, (_, i) => { const row = toCells(parse(pool.splice(Math.floor(r() * pool.length), 1)[0])); return { row, x: w * (i % 2 ? 0.42 + r() * 0.2 : 0.02 + r() * 0.12), y: (h - 90) * (Math.floor(i / 2) / 5) + r() * 16, turn: r() * 16 - 8, size: 15 + r() * 7 }; }).sort(() => r() - 0.5); });
  const [n, setN] = useState(1);
  useEffect(() => { const tick = setInterval(() => setN((x) => Math.min(items.length, x + 1)), 150); return () => clearInterval(tick); }, [items.length]);
  return <>{items.slice(0, n).map((q, i) => <View key={i} style={{ position: 'absolute', left: q.x, top: q.y, transform: [{ rotate: `${q.turn}deg` }] }}><Enter seed={seed + i}><MathView row={q.row} size={q.size} color={i % 3 === 2 ? t.accent : t.lcdInk} /></Enter></View>)}</>;
}
