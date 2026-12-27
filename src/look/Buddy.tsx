/** The little character on the display. It watches the key you press and reacts to answers. */
import React, { memo, useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Buddy as Kind, Theme } from './theme';
import { ART } from './sprites';
import { mix } from './color';
import { bus, native } from '../fx/bus';
import { MOVES, moveNames, useChannels } from '../fx/moves';

type Mood = 'idle' | 'happy' | 'sad' | 'think';
type Eye = { x: number; y: number; r: number; look: 'white' | 'led' | 'dot' };
const pair = (x1: number, x2: number, y: number, r: number, look: Eye['look']): Eye[] => [{ x: x1, y, r, look }, { x: x2, y, r, look }];
const EYES: Record<Kind, Eye[]> = {
  calc: pair(38, 62, 31, 7, 'dot'), spider: pair(37, 63, 50, 13, 'white'), robot: pair(36, 64, 47, 10, 'led'), cat: pair(33, 67, 52, 9, 'white'), sketch: pair(38, 60, 27, 8, 'white'), chalk: pair(38, 62, 40, 10, 'white'), slime: pair(36, 64, 54, 9, 'white'),
};
const MOUTH: Record<Kind, [number, number, number]> = { calc: [50, 41, 7], spider: [50, 68, 7], robot: [50, 64, 10], cat: [50, 70, 6], sketch: [49, 38, 6], chalk: [50, 56, 7], slime: [50, 70, 8] };

function body(kind: Kind, t: Theme) {
  const k = t.outline, a = t.keys.op.face, line = { stroke: k, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  switch (kind) {
    case 'calc': case 'sketch': {
      const shell = kind === 'sketch' ? '#F0AE3C' : t.keys.go.face, face = kind === 'sketch' ? '#CDEBF5' : t.id === 'classic' ? '#EAF3DF' : mix(t.keys.num.face, '#FFFFFF', 0.5);
      return <G transform={kind === 'sketch' ? 'rotate(-7 50 50)' : undefined}>
        {kind === 'sketch' && <Path d="M80 12l8 6v72l-8 6z" fill="#5C6FC4" {...line} />}
        <Rect x={18} y={6} width={64} height={88} rx={11} fill={shell} {...line} /><Rect x={26} y={14} width={48} height={33} rx={6} fill={face} {...line} />
        {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <Rect key={`${r}${c}`} x={27 + c * 16.500} y={54 + r * 12.500} width={12} height={8.500} rx={2.500} fill={c === 2 ? t.keys.wipe.face : kind === 'sketch' ? '#8FCBE0' : t.keys.num.face} stroke={k} strokeWidth={1.800} />))}
      </G>;
    }
    case 'spider': return <>
      <Path d="M50 0V26" stroke={mix(t.lcd, t.lcdInk, 0.5)} strokeWidth={2} />
      <Path d="M28 50C10 40 8 30 6 22M26 60C10 58 4 60 2 70M30 72C18 80 14 88 14 97M72 50c18-10 20-20 22-28M74 60c16-2 22 0 24 10M70 72c12 8 16 16 16 25" fill="none" stroke="#15161A" strokeWidth={5} strokeLinecap="round" />
      <Ellipse cx={50} cy={57} rx={30} ry={31} fill="#15161A" /><Path d="M50 76l5 6-5 8-5-8z" fill={t.keys.wipe.face === '#15161A' ? '#C4161C' : t.keys.wipe.face} />
    </>;
    case 'robot': return <>
      <Path d="M50 20V8" {...line} stroke={mix(t.lcd, t.lcdInk, 0.6)} /><Circle cx={50} cy={7} r={5} fill={t.keys.wipe.face} />
      <Rect x={6} y={42} width={10} height={20} rx={4} fill={t.keys.op.face} /><Rect x={84} y={42} width={10} height={20} rx={4} fill={t.keys.op.face} />
      <Rect x={14} y={20} width={72} height={62} rx={14} fill={mix(t.keys.num.face, '#7C8A94', 0.25)} {...line} /><Rect x={22} y={31} width={56} height={42} rx={10} fill="#0A1A1D" />
      <Path d="M38 82v8M62 82v8" stroke={mix(t.keys.num.face, '#000000', 0.3)} strokeWidth={9} />
    </>;
    case 'cat': return <>
      <Path d="M22 78q28 16 56 0l-5 17H27z" fill="#F29A4A" {...line} />
      <Path d="M17 46Q8 20 20 7q15 6 26 20M83 46Q92 20 80 7 65 13 54 27" fill="#F29A4A" {...line} /><Path d="M23 33q-3-12 0-18 8 4 13 13zM77 33q3-12 0-18-8 4-13 13z" fill="#FFC9B0" />
      <Path d="M50 22c26 0 38 15 38 32S72 83 50 83 12 71 12 54s12-32 38-32z" fill="#F7A95C" {...line} />
      <Path d="M50 24v13M39 26l3 10M61 26l-3 10M14 50l11 3M15 60l10-1M86 50l-11 3M85 60l-10-1" stroke="#C9651B" strokeWidth={4} strokeLinecap="round" />
      <Ellipse cx={50} cy={68} rx={17} ry={12} fill="#FFF1E0" /><Path d="M46 60h8l-4 5z" fill="#E0607E" stroke="#E0607E" strokeWidth={2} strokeLinejoin="round" />
      <G transform="translate(29 78) scale(1.75 1.05)">{ART.bow(t.id === 'kitty' ? '#D51F3C' : t.keys.wipe.face, t.keys.go.face, k)}</G>
    </>;
    case 'chalk': return <>
      <Path d="M31 10q19 -9 38 0V84q-19 9 -38 0z" fill="#F7F4EA" {...line} stroke={mix('#F7F4EA', '#000000', 0.45)} /><Path d="M31 16q19 9 38 0" stroke={mix('#F7F4EA', '#000000', 0.2)} strokeWidth={2} fill="none" />
      <Path d="M47 40h6" stroke="#2A2F33" strokeWidth={3} /><Path d="M31 66L14 54M69 66l19-14M88 52l6-14" stroke="#F7F4EA" strokeWidth={5} strokeLinecap="round" fill="none" /><Path d="M88 52l9-19" stroke={t.keys.op.ink === '#FFD86B' ? '#FFD86B' : a} strokeWidth={4} strokeLinecap="round" />
    </>;
    case 'slime': return <>
      <Path d="M24 84h52v-8h10V56h-8V40h-8V30H58v-8H42v8H30v10h-8v16h-8v20h10z" fill={t.id === 'bit' ? '#4FCB5B' : t.keys.go.face} {...line} strokeLinejoin="miter" /><Path d="M34 38h10v6H34z" fill="#FFFFFF" opacity={0.7} />
    </>;
  }
}

export const Buddy = memo(function Buddy({ kind, t, size, still }: { kind: Kind; t: Theme; size: number; still?: boolean }) {
  const [mood, setMood] = useState<Mood>('idle');
  const [look] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [lid] = useState(() => new Animated.Value(1));
  const ch = useChannels();
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const u = size / 100;

  useEffect(() => {
    if (still) return;
    let rest: ReturnType<typeof setTimeout>, blink: ReturnType<typeof setTimeout>, idle: ReturnType<typeof setTimeout>;
    const feel = (m: Mood, ms: number) => { clearTimeout(rest); setMood(m); rest = setTimeout(() => setMood('idle'), ms); };
    const gaze = (x: number, y: number) => Animated.spring(look, { toValue: { x, y }, friction: 6, tension: 90, useNativeDriver: native }).start();
    const nextBlink = () => { blink = setTimeout(() => { Animated.sequence([Animated.timing(lid, { toValue: 0.08, duration: 70, useNativeDriver: native }), Animated.timing(lid, { toValue: 1, duration: 110, useNativeDriver: native })]).start(); nextBlink(); }, 1400 + Math.random() * 3600); };
    const nextIdle = () => { idle = setTimeout(() => { if (Math.random() < 0.5) gaze((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.4); nextIdle(); }, 2600 + Math.random() * 3000); };
    nextBlink(); nextIdle();
    const jump = (names: string[]) => MOVES[names[Math.floor(Math.random() * names.length)]](ch, Math.random).start();
    const off = [
      bus.on('press', (p) => box.current?.measureInWindow((x, y, w, h) => { const dx = p.x - x - w / 2, dy = p.y - y - h / 2, d = Math.hypot(dx, dy) || 1; gaze(dx / d, dy / d); })),
      bus.on('answer', () => { feel('happy', 2200); jump(moveNames.big); }),
      bus.on('oops', () => { feel('sad', 2400); jump(['shake', 'pancake']); }),
      bus.on('think', () => feel('think', 3000)),
    ];
    return () => { off.forEach((f) => f()); clearTimeout(rest); clearTimeout(blink); clearTimeout(idle); };
  }, [ch, lid, look, still]);

  const [mx, my, mr] = MOUTH[kind], led = kind === 'robot', ink = led ? t.lcdInk : '#15181C', light = kind === 'spider' ? '#FFFFFF' : ink;
  const mouth = mood === 'happy' ? `M${mx - mr} ${my - 2}Q${mx} ${my + mr * 1.5} ${mx + mr} ${my - 2}` : mood === 'sad' ? `M${mx - mr} ${my + 4}Q${mx} ${my - mr * 0.8} ${mx + mr} ${my + 4}` : mood === 'think' ? `M${mx - mr * 0.6} ${my + 1}L${mx + mr * 0.8} ${my - 1}` : `M${mx - mr * 0.7} ${my}Q${mx} ${my + mr * 0.7} ${mx + mr * 0.7} ${my}`;
  return (
    <View ref={box} collapsable={false} style={{ width: size, height: size }}>
      <Animated.View style={[{ width: size, height: size }, ch.style]}>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible' }}>{body(kind, t)}<Path d={mouth} stroke={light} strokeWidth={3} fill="none" strokeLinecap="round" /></Svg>
        {EYES[kind].map((e, i) => {
          const r = e.r * u, reach = r * (e.look === 'dot' ? 0.35 : 0.42);
          const shift = { transform: [{ translateX: Animated.multiply(look.x, reach) }, { translateY: Animated.multiply(look.y, reach) }] };
          const slant = kind === 'spider' ? [{ rotate: i ? '-24deg' : '24deg' }] : [];
          return (
            <Animated.View key={i} style={{ position: 'absolute', left: e.x * u - r, top: e.y * u - r, width: r * 2, height: r * 2, alignItems: 'center', justifyContent: 'center', transform: [{ scaleY: lid }, ...slant] }}>
              {e.look === 'white' && <View style={{ position: 'absolute', width: r * 2, height: kind === 'spider' ? r * 1.6 : r * 2, borderRadius: kind === 'slime' ? 0 : r, borderTopLeftRadius: kind === 'spider' && !i ? r * 0.3 : kind === 'slime' ? 0 : r, borderTopRightRadius: kind === 'spider' && i ? r * 0.3 : kind === 'slime' ? 0 : r, backgroundColor: '#FFFFFF', borderWidth: kind === 'chalk' ? Math.max(1.5, r * 0.22) : kind === 'spider' ? 0 : Math.max(1, r * 0.16), borderColor: '#2A2F33' }} />}
              {mood === 'happy' && e.look !== 'white'
                ? <Svg width={r * 2} height={r * 2} viewBox="0 0 20 20"><Path d="M3 13Q10 3 17 13" stroke={ink} strokeWidth={4} fill="none" strokeLinecap="round" /></Svg>
                : <Animated.View style={[{ width: e.look === 'white' ? r * 0.95 : r * 1.35, height: e.look === 'white' ? r * 0.95 : e.look === 'led' ? r * 1.7 : r * 1.6, borderRadius: kind === 'slime' ? 0 : e.look === 'led' ? r * 0.35 : r, backgroundColor: ink }, shift]} />}
            </Animated.View>
          );
        })}
      </Animated.View>
    </View>
  );
});
