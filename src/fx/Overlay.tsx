/** The layer above everything where bursts and visitors play. It never blocks a tap. */
import React, { memo, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Piece, burstOf, sample } from './bursts';
import { bus, native } from './bus';
import { PACKED, Sprite } from '../look/sprites';
import { Buddy } from '../look/Buddy';
import { stream } from '../look/genes';
import { readable } from '../look/color';
import { Theme, useTheme } from '../look/theme';

type Shot = { key: number; kind: string; x: number; y: number; w: number; label: string; color: string; seed: number };
const MOST = 4;

export function Overlay({ w, h, name }: { w: number; h: number; name?: string }) {
  const t = useTheme();
  const [shots, setShots] = useState<Shot[]>([]);
  const [visit, setVisit] = useState<number | null>(null);
  useEffect(() => {
    let n = 0;
    const off = [
      bus.on('burst', (b) => setShots((s) => [...s.slice(1 - MOST), { ...b, key: ++n }])),
      bus.on('cameo', ({ seed }) => setVisit(seed)),
    ];
    return () => off.forEach((f) => f());
  }, []);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', zIndex: 20 }]}>
      {shots.map((s) => <Shoot key={s.key} shot={s} t={t} w={w} h={h} name={name} done={() => setShots((x) => x.filter((q) => q.key !== s.key))} />)}
      {visit !== null && <Visitor key={visit} seed={visit} t={t} w={w} h={h} done={() => setVisit(null)} />}
    </View>
  );
}

const Shoot = memo(function Shoot({ shot, t, w, h, name, done }: { shot: Shot; t: Theme; w: number; h: number; name?: string; done: () => void }) {
  const [clock] = useState(() => new Animated.Value(0));
  const [pieces] = useState(() => { const b = burstOf(shot.kind); return b ? b.pieces({ x: shot.x, y: shot.y, w: shot.w, W: w, H: h, r: stream(shot.seed), label: shot.label }).map((p) => ({ p, k: sample(p) })) : []; });
  useEffect(() => {
    const run = Animated.timing(clock, { toValue: 1, duration: burstOf(shot.kind)?.ms ?? 1, easing: Easing.linear, useNativeDriver: native });
    run.start(({ finished }) => { if (finished) done(); });
    return () => run.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      {pieces.map(({ p, k }, i) => {
        const on = (out: number[] | string[]) => clock.interpolate({ inputRange: k.at, outputRange: out as number[] });
        return (
          <Animated.View key={i} style={[boxOf(p), { opacity: on(k.o), transform: [{ translateX: on(k.x) }, { translateY: on(k.y) }, { rotate: on(k.r) }, { scale: on(k.s) }] }]}>
            <Look p={p} shot={shot} t={t} name={name} />
          </Animated.View>
        );
      })}
    </>
  );
});

/** Every piece gets a real box centred on the origin; Android may clip children of a zero-sized view. */
function boxOf(p: Piece): ViewStyle {
  const [w, h] = p.draw === 'word' ? [320, 200] : p.draw === 'label' || p.draw === 'digit' ? [Math.max(120, p.size * 4), p.size * 1.6] : p.draw === 'line' ? [p.size, 4] : [p.size, p.size];
  return { position: 'absolute', width: w, height: h, left: -w / 2, top: -h / 2, alignItems: 'center', justifyContent: 'center' };
}

function Look({ p, shot, t, name }: { p: Piece; shot: Shot; t: Theme; name?: string }) {
  const pack = PACKED[t.pack], tint = t.pop[p.tint % t.pop.length] ?? shot.color, other = t.pop[(p.tint + 1) % t.pop.length] ?? '#FFFFFF';
  // Four offset copies make an outline that holds up on any background.
  const words = (text: string, size: number, color: string, halo: string) => (
    <View>
      {(size < 30 ? [[1.3, 1.3]] : [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]).map(([x, y], i) => <Text key={i} allowFontScaling={false} style={{ position: 'absolute', left: x, top: y, paddingHorizontal: 4, fontFamily: t.font.bold, fontSize: size * t.font.scale, color: halo }}>{text}</Text>)}
      <Text allowFontScaling={false} style={{ paddingHorizontal: 4, fontFamily: t.font.bold, fontSize: size * t.font.scale, color }}>{text}</Text>
    </View>
  );
  switch (p.draw) {
    // Now and then a piece carries the owner's own initial.
    case 'art': return name && p.pick % 9 === 0 ? words([...name][0].toUpperCase(), p.size * 1.1, tint, readable(tint)) : <Sprite name={pack.art[p.pick % pack.art.length]} size={p.size} a={tint} b={other} ink={t.outline} />;
    case 'word': { const text = pack.words[p.pick % pack.words.length], s = Math.max(p.size * 3, text.length * p.size * 0.78); return <><View style={{ position: 'absolute' }}><Sprite name="burst" size={s} a={tint} b={other} ink={t.outline} /></View>{words(text, p.size * (text.length > 5 ? 0.72 : 0.9), readable(tint), tint)}</>; }
    case 'label': return words(shot.label, p.size, shot.color, readable(shot.color));
    case 'digit': return words(String(p.pick % 10), p.size, tint, readable(tint));
    case 'dot': return <View style={{ width: p.size, height: p.size, borderRadius: p.size / 2, backgroundColor: tint }} />;
    case 'chip': return <View style={{ width: p.size, height: p.size, borderRadius: 2, backgroundColor: p.pick % 3 ? shot.color : tint }} />;
    case 'ring': return <View style={{ width: p.size, height: p.size, borderRadius: p.size / 2, borderWidth: 5, borderColor: tint }} />;
    case 'line': return <View style={{ width: p.size, height: 3, borderRadius: 2, backgroundColor: readable(t.body, tint, 2) }} />;
  }
}

/** A rare visitor: the buddy wanders across the screen, a different way each time. */
function Visitor({ seed, t, w, h, done }: { seed: number; t: Theme; w: number; h: number; done: () => void }) {
  const [clock] = useState(() => new Animated.Value(0));
  const [k] = useState(() => {
    const r = stream(seed), way = Math.floor(r() * 4), flip = r() < 0.5 ? -1 : 1, y = h * (0.42 + r() * 0.35);
    const paths: ((q: number) => { x: number; y: number; r?: number })[] = [
      (q) => ({ x: w / 2 + flip * (w / 2 + 70) * (1 - 2 * q), y: y - Math.abs(Math.sin(q * 16)) * 46, r: Math.sin(q * 16) * 10 }),
      (q) => ({ x: w * (0.25 + 0.5 * (flip > 0 ? 1 : 0)) + Math.sin(q * 12) * 20, y: -80 + Math.sin(q * Math.PI) * (h * 0.62), r: Math.sin(q * 12) * 12 }),
      (q) => ({ x: w * (flip > 0 ? 0.76 : 0.24), y: h + 80 - Math.min(1, Math.sin(q * Math.PI) * 1.5) * 200, r: Math.sin(q * 20) * 8 }),
      (q) => ({ x: w / 2 + Math.cos(q * 9 * flip) * w * 0.4 * (1 - q * 0.3), y: h * 0.5 + Math.sin(q * 9) * h * 0.24 - (q > 0.85 ? (q - 0.85) * h * 5 : 0) + (q < 0.12 ? (0.12 - q) * h * 5 : 0), r: q * 720 * flip }),
    ];
    return sample({ draw: 'art', size: 90, pick: 0, tint: 0, path: paths[way] });
  });
  useEffect(() => {
    const run = Animated.timing(clock, { toValue: 1, duration: 3000, easing: Easing.linear, useNativeDriver: native });
    run.start(({ finished }) => { if (finished) done(); });
    return () => run.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const on = (out: number[] | string[]) => clock.interpolate({ inputRange: k.at, outputRange: out as number[] });
  return <Animated.View style={{ position: 'absolute', left: -48, top: -48, transform: [{ translateX: on(k.x) }, { translateY: on(k.y) }, { rotate: on(k.r) }] }}><Buddy kind={t.buddy} t={t} size={96} still /></Animated.View>;
}
