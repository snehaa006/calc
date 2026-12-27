/** The little character on the display. It watches the key you press and reacts to answers. */
import React, { memo, useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Buddy as Kind, Theme } from './theme';
import { ART, DIGITS } from './sprites';
import { contrast, mix, readable } from './color';
import { Head, headOf } from './shapes';
import { bus, native } from '../fx/bus';
import { MOVES, anyMove, play, useChannels } from '../fx/moves';

type Mood = 'idle' | 'happy' | 'sad' | 'think';
type Eye = { x: number; y: number; r: number; look: 'white' | 'led' | 'dot'; tilt?: number; lid?: boolean; pupil?: 'tiny' | 'slit' | string };
/** The first seven are drawn whole; the rest are a head with parts put on it. */
type Whole = 'calc' | 'spider' | 'robot' | 'cat' | 'sketch' | 'chalk' | 'slime';
const pair = (x1: number, x2: number, y: number, r: number, look: Eye['look']): Eye[] => [{ x: x1, y, r, look }, { x: x2, y, r, look }];
const EYES: Record<Whole, Eye[]> = {
  calc: pair(38, 62, 31, 7, 'dot'), spider: pair(37, 63, 50, 13, 'white'), robot: pair(36, 64, 47, 10, 'led'), cat: pair(33, 67, 52, 9, 'white'), sketch: pair(38, 60, 27, 8, 'white'), chalk: pair(38, 62, 40, 10, 'white'), slime: pair(36, 64, 54, 9, 'white'),
};
const MOUTH: Record<Whole, [number, number, number]> = { calc: [50, 41, 7], spider: [50, 68, 7], robot: [50, 64, 10], cat: [50, 70, 6], sketch: [49, 38, 6], chalk: [50, 56, 7], slime: [50, 70, 8] };

/** Where a hat sits on the drawn characters. */
const CROWN: Record<Whole, number> = { calc: 7, spider: 27, robot: 21, cat: 23, sketch: 8, slime: 23, chalk: 8 };
const isWhole = (k: Kind): k is Whole => k in EYES;

/** Eyes for a made-up head, in ten styles. On a number face the pupils are the number's own digits. */
function eyesFor(h: Head, t: Theme): Eye[] {
  const { eyeX: x, eyeY: y, eyeR: r } = h, at = (dx: number, k: number, more: Partial<Eye> = {}): Eye => ({ x: 50 + dx, y, r: r * k, look: 'white', ...more });
  if (t.mask.numeral) return [at(-x, 1.35, { pupil: `#${t.digits[0]}` }), at(x, 1.35, { pupil: `#${t.digits[1]}` })];
  switch (t.mask.eyes) {
    case 1: return [at(-x, 1.1), at(x, 1.1)];
    case 2: return [at(-x, 1, { look: 'led' }), at(x, 1, { look: 'led' })];
    case 3: return [at(-x, 1.5, { pupil: 'tiny' }), at(x, 0.9, { pupil: 'tiny' })];
    case 4: return [at(-x, 1.2, { lid: true }), at(x, 1.2, { lid: true })];
    case 5: return [at(0, 1.9)];
    case 6: return [at(-x * 1.35, 0.95), at(0, 1.05, { y: y - 7 }), at(x * 1.35, 0.95)];
    case 7: return [at(-x, 1.25), at(x, 1.25)];
    case 8: return [at(-x, 1.15, { tilt: 24 }), at(x, 1.15, { tilt: -24 })];
    case 9: return [at(-x, 1.2, { pupil: 'slit' }), at(x, 1.2, { pupil: 'slit' })];
    default: return [at(-x, 1, { look: 'dot' }), at(x, 1, { look: 'dot' })];
  }
}
/** The head's colour: one of the key colours that shows up against the display. */
function skinOf(t: Theme): string {
  const pool = [t.keys.go.face, t.keys.op.face, t.keys.wipe.face, t.keys.num.face], from = t.mould % 4, fits = [0, 1, 2, 3].map((i) => pool[(from + i) % 4]).filter((c) => contrast(c, t.lcd) > 1.45);
  return fits[0] ?? t.accent;
}
const digit = (d: string, x: number, y: number, size: number, color: string, turn = 0, key?: string, heavy = 3.2) => <G key={key} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)}) scale(${(size / 24).toFixed(3)}) translate(-12 -12)`}><Path d={DIGITS[Number(d)]} stroke={color} strokeWidth={heavy} fill="none" strokeLinecap="round" strokeLinejoin="round" /></G>;

function madeBody(h: Head, t: Theme) {
  const skin = skinOf(t), ink = readable(skin), line = { stroke: t.outline, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }, blush = mix(skin, '#F2557A', 0.55), x = h.eyeX, limbs = mix(skin, ink, 0.25);
  if (t.mask.numeral) {
    // The number itself, written round and round as the edge of the head, with a digit for a nose.
    const n = 17, step = h.points.length / n;
    return <>
      <Path d={h.path} fill={skin} stroke={skin} strokeWidth={9} strokeLinejoin="round" />
      {Array.from({ length: n }, (_, i) => { const [px, py] = h.points[Math.floor(i * step)]; return digit(t.digits[i % t.digits.length], px, py, 14.5, ink, (Math.atan2(py - 57, px - 50) * 180) / Math.PI + 90, String(i), 3.6); })}
      {digit(t.digits[2], 50, h.eyeY + 11, 13, ink)}
    </>;
  }
  return <>
    {t.mask.extra === 6 && <Path d={`M${50 - h.wide + 4} 62Q${50 - h.wide - 12} 52 ${50 - h.wide - 8} 38M${50 + h.wide - 4} 62Q${50 + h.wide + 12} 52 ${50 + h.wide + 8} 38`} stroke={limbs} strokeWidth={6} fill="none" strokeLinecap="round" />}
    <Path d={h.path} fill={skin} {...line} />
    {t.mask.extra === 1 && [-1, 1].map((s) => <Ellipse key={s} cx={50 + s * (x + 8)} cy={h.eyeY + 12} rx={5} ry={3.2} fill={blush} />)}
    {t.mask.extra === 2 && [-1, 1].flatMap((s) => [[4, 10], [9, 12], [6, 15]].map(([a, b]) => <Circle key={`${s}${a}`} cx={50 + s * (x + a - 2)} cy={h.eyeY + b} r={1.4} fill={limbs} />))}
    {t.mask.extra === 3 && <><Circle cx={50 + x} cy={h.eyeY} r={h.eyeR * 1.7} stroke={t.keys.wipe.face} strokeWidth={2.6} fill="none" /><Path d={`M${50 + x + h.eyeR * 1.4} ${h.eyeY + h.eyeR}q6 12 2 24`} stroke={t.keys.wipe.face} strokeWidth={1.6} fill="none" /></>}
    {t.mask.extra === 4 && <G transform="translate(35 80) scale(1.25 0.9)">{ART.bow(t.keys.wipe.face, t.keys.op.face, t.outline)}</G>}
    {t.mask.extra === 5 && <Ellipse cx={50 - x} cy={h.eyeY} rx={h.eyeR * 1.8} ry={h.eyeR * 2.1} fill={mix(skin, ink, 0.22)} transform={`rotate(-14 ${50 - x} ${h.eyeY})`} />}
    {t.mask.extra === 7 && <G transform={`rotate(-28 ${50 + x + 6} ${h.eyeY - 15})`}><Rect x={50 + x - 4} y={h.eyeY - 18} width={20} height={7} rx={3.5} fill="#F3D3AE" stroke={t.outline} strokeWidth={1.4} /><Rect x={50 + x + 2.5} y={h.eyeY - 17} width={7} height={5} fill="#E2B384" /></G>}
    {t.mask.eyes === 7 && <><Path d={`M${50 - x + h.eyeR * 1.6} ${h.eyeY}H${50 + x - h.eyeR * 1.6}`} stroke={ink} strokeWidth={2.6} />{[-1, 1].map((s) => <Circle key={s} cx={50 + s * x} cy={h.eyeY} r={h.eyeR * 1.6} stroke={ink} strokeWidth={2.8} fill="none" />)}</>}
  </>;
}

/** Eleven hats, sitting on (50, y). */
function hat(n: number, y: number, t: Theme) {
  const a = t.keys.wipe.face, b = t.keys.op.face, line = { stroke: t.outline, strokeWidth: 2.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  switch (n) {
    case 1: return <><Path d={`M50 ${y - 26}L65 ${y + 4}Q50 ${y + 9} 35 ${y + 4}Z`} fill={a} {...line} /><Path d={`M43 ${y - 9}l13 5M39 ${y - 1}l19 6`} stroke={b} strokeWidth={3} /><Circle cx={50} cy={y - 26} r={4} fill={b} {...line} /></>;
    case 2: return <><Path d={`M32 ${y + 5}L29 ${y - 14}l11 8 10-14 10 14 11-8-3 19q-18 5-36 0z`} fill="#F7C531" {...line} /><Circle cx={50} cy={y - 1} r={2.8} fill={a} /></>;
    case 3: return <><Path d={`M50 ${y + 3}q-7-12 0-20`} stroke={mix(t.lcd, t.lcdInk, 0.65)} strokeWidth={3} fill="none" strokeLinecap="round" /><Circle cx={50} cy={y - 19} r={5.5} fill={a} {...line} /></>;
    case 4: return <G transform={`translate(${50 - 18} ${y - 15}) scale(1.5)`}>{ART.bow(a, b, t.outline)}</G>;
    case 5: return <><Path d={`M27 ${y + 9}Q27 ${y - 19} 50 ${y - 19}T73 ${y + 9}Z`} fill={a} {...line} /><Rect x={24} y={y + 4} width={52} height={9} rx={4.5} fill={b} {...line} /><Circle cx={50} cy={y - 20} r={5} fill={b} {...line} /></>;
    case 6: return <Path d={`M30 ${y + 11}Q18 ${y} 23 ${y - 14}q5 13 17 16zM70 ${y + 11}Q82 ${y} 77 ${y - 14}q-5 13-17 16z`} fill={b} {...line} />;
    case 7: return <Ellipse cx={50} cy={y - 10} rx={19} ry={5.5} stroke="#F7C531" strokeWidth={4.5} fill="none" />;
    case 8: return <><Path d={`M50 ${y + 3}V${y - 9}`} stroke="#3F8B45" strokeWidth={3.4} strokeLinecap="round" /><Path d={`M50 ${y - 8}Q38 ${y - 24} 29 ${y - 13} 38 ${y - 3} 50 ${y - 8}zM50 ${y - 8}q8-18 20-9-5 13-20 9z`} fill="#5DB85B" {...line} strokeWidth={1.8} /></>;
    case 9: return <><Rect x={35} y={y - 22} width={30} height={25} rx={2} fill="#1E1F27" {...line} /><Rect x={35} y={y - 6} width={30} height={6} fill={a} /><Rect x={25} y={y + 1} width={50} height={6} rx={3} fill="#1E1F27" {...line} /></>;
    case 10: return <><Path d={`M20 ${y + 30}V${y + 16}Q22 ${y - 7} 50 ${y - 7}T80 ${y + 16}V${y + 30}`} stroke={mix(t.lcd, t.lcdInk, 0.75)} strokeWidth={5} fill="none" /><Rect x={12} y={y + 21} width={13} height={22} rx={6} fill={a} {...line} /><Rect x={75} y={y + 21} width={13} height={22} rx={6} fill={a} {...line} /></>;
    case 11: return <Path d={`M34 ${y + 8}q-6-16 5-19 1 5 4 6 1-15 13-18-1 9 3 11 6-6 10-3-5 5-2 11 3 5-1 12-16-7-32 0z`} fill={mix(a, '#000000', 0.25)} {...line} />;
    default: return null;
  }
}

/** Idle mouths, in ten styles. When something happens they all change to the same few feelings. */
function mouthFor(n: number, x: number, y: number, r: number, ink: string, tooth: string) {
  const s = { stroke: ink, strokeWidth: 3, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (n) {
    case 1: return <><Path d={`M${x - r * 1.3} ${y - 3}H${x + r * 1.3}Q${x + r} ${y + r * 1.2} ${x} ${y + r * 1.2}T${x - r * 1.3} ${y - 3}Z`} {...s} fill={ink} strokeWidth={2} /><Path d={`M${x - r} ${y - 2}h${r * 2}v3h${-r * 2}z`} fill={tooth} /></>;
    case 2: return <Path d={`M${x - r * 0.9} ${y}h${r * 1.8}`} {...s} />;
    case 3: return <Ellipse cx={x} cy={y + 1} rx={r * 0.55} ry={r * 0.7} fill={ink} />;
    case 4: return <Path d={`M${x - r * 1.1} ${y - 1}q${r * 0.55} ${r * 0.9} ${r * 1.1} 0q${r * 0.55} ${r * 0.9} ${r * 1.1} 0`} {...s} />;
    case 5: return <><Path d={`M${x - r * 1.1} ${y - 1}q${r * 1.1} ${r * 0.8} ${r * 2.2} 0`} {...s} /><Path d={`M${x - r * 0.7} ${y + 1}l2 5 2.500-4zM${x + r * 0.7} ${y + 1}l-2 5-2.500-4z`} fill={tooth} stroke={ink} strokeWidth={1} /></>;
    case 6: return <><Path d={`M${x - r} ${y - 1}Q${x} ${y + r} ${x + r} ${y - 1}`} {...s} /><Path d={`M${x} ${y + r * 0.4}h${r * 0.8}v4a${r * 0.4} ${r * 0.4} 0 0 1-${r * 0.8} 0z`} fill="#F2708F" stroke={ink} strokeWidth={1.4} /></>;
    case 7: return <Path d={`M${x - r * 1.2} ${y + 1}l${r * 0.4} -4 ${r * 0.4} 5 ${r * 0.4} -5 ${r * 0.4} 5 ${r * 0.4} -5 ${r * 0.4} 4`} {...s} strokeWidth={2.4} />;
    case 8: return <Path d={`M${x - r * 0.8} ${y + 2}Q${x + r * 0.4} ${y + 4} ${x + r} ${y - 4}`} {...s} />;
    case 9: return <Path d={`M${x} ${y - 3}q-3-5-8-2-5 4-9 1 2 8 9 7 6 0 8-4 2 4 8 4 7 1 9-7-4 3-9-1-5-3-8 2z`} fill={ink} />;
    default: return <Path d={`M${x - r * 0.7} ${y}Q${x} ${y + r * 0.7} ${x + r * 0.7} ${y}`} {...s} />;
  }
}

function body(kind: Whole, t: Theme) {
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
    const jump = (sad = false) => { ch.reset(); (sad ? MOVES[Math.random() < 0.5 ? 'shake' : 'pancake'](ch, Math.random) : play(ch, anyMove(Math.random, 1.25))).start(); };
    const off = [
      bus.on('press', (p) => box.current?.measureInWindow((x, y, w, h) => { const dx = p.x - x - w / 2, dy = p.y - y - h / 2, d = Math.hypot(dx, dy) || 1; gaze(dx / d, dy / d); })),
      bus.on('answer', () => { feel('happy', 2200); jump(); }),
      bus.on('oops', () => { feel('sad', 2400); jump(true); }),
      bus.on('think', () => feel('think', 3000)),
    ];
    return () => { off.forEach((f) => f()); clearTimeout(rest); clearTimeout(blink); clearTimeout(idle); };
  }, [ch, lid, look, still]);

  // A hat needs headroom, so whoever wears one shrinks a little and sits lower.
  const whole = isWhole(kind) ? kind : null, head = whole ? null : headOf(kind, t.mould), wears = t.mask.top > 0 && !(whole === 'robot' && t.mask.top === 3), z = wears ? 0.8 : 1, ox = 50 * (1 - z), oy = 97 * (1 - z);
  const eyes = head ? eyesFor(head, t) : EYES[whole!], [mx, my, mr] = head ? [50, head.mouthY, 7.5] : MOUTH[whole!];
  const skin = head ? skinOf(t) : '#FFFFFF', led = kind === 'robot', ink = led ? (contrast(t.lcdInk, '#0A1A1D') > 4 ? t.lcdInk : '#7DF7EA') : '#15181C', light = head ? readable(skin) : kind === 'spider' ? '#FFFFFF' : ink;
  const feeling = mood === 'happy' ? `M${mx - mr} ${my - 2}Q${mx} ${my + mr * 1.5} ${mx + mr} ${my - 2}` : mood === 'sad' ? `M${mx - mr} ${my + 4}Q${mx} ${my - mr * 0.8} ${mx + mr} ${my + 4}` : mood === 'think' ? `M${mx - mr * 0.6} ${my + 1}L${mx + mr * 0.8} ${my - 1}` : `M${mx - mr * 0.7} ${my}Q${mx} ${my + mr * 0.7} ${mx + mr * 0.7} ${my}`;
  const mouth = head && t.mask.numeral ? digit(t.digits[3], mx, my + 3, mood === 'happy' ? 19 : 14, light, mood === 'sad' ? -90 : 90) : head && mood === 'idle' ? mouthFor(t.mask.mouth, mx, my, mr, light, light === '#FFFFFF' ? mix(skin, '#000000', 0.5) : '#FFFFFF') : <Path d={feeling} stroke={light} strokeWidth={3} fill="none" strokeLinecap="round" />;
  return (
    <View ref={box} collapsable={false} style={{ width: size, height: size }}>
      <Animated.View style={[{ width: size, height: size }, ch.style]}>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible' }}><G transform={`translate(${ox} ${oy}) scale(${z})`}>{head ? madeBody(head, t) : body(whole!, t)}{mouth}{wears && hat(t.mask.top, head ? head.top : CROWN[whole!], t)}</G></Svg>
        {eyes.map((e, i) => {
          const r = e.r * u * z, reach = r * (e.look === 'dot' ? 0.35 : 0.42), round = kind === 'slime' ? 0 : r, spider = kind === 'spider', tilt = spider ? (i ? -24 : 24) : e.tilt ?? 0;
          const shift = { transform: [{ translateX: Animated.multiply(look.x, reach) }, { translateY: Animated.multiply(look.y, reach) }] };
          const [pw, ph] = e.look === 'white' ? (e.pupil === 'tiny' ? [0.6, 0.6] : e.pupil === 'slit' ? [0.5, 1.4] : [0.95, 0.95]) : e.look === 'led' ? [1.35, 1.7] : [1.35, 1.6], dark = head && e.look !== 'white' ? light : ink;
          return (
            <Animated.View key={i} style={{ position: 'absolute', left: (ox + e.x * z) * u - r, top: (oy + e.y * z) * u - r, width: r * 2, height: r * 2, alignItems: 'center', justifyContent: 'center', transform: [{ scaleY: lid }, { rotate: `${tilt}deg` }] }}>
              {e.look === 'white' && <View style={{ position: 'absolute', width: r * 2, height: tilt ? r * 1.6 : r * 2, borderRadius: round, borderTopLeftRadius: tilt > 0 ? r * 0.3 : round, borderTopRightRadius: tilt < 0 ? r * 0.3 : round, backgroundColor: '#FFFFFF', borderWidth: kind === 'chalk' ? Math.max(1.5, r * 0.22) : spider ? 0 : Math.max(1, r * 0.16), borderColor: '#2A2F33' }} />}
              {mood === 'happy' && e.look !== 'white'
                ? <Svg width={r * 2} height={r * 2} viewBox="0 0 20 20"><Path d="M3 13Q10 3 17 13" stroke={dark} strokeWidth={4} fill="none" strokeLinecap="round" /></Svg>
                : e.pupil?.[0] === '#'
                  ? <Animated.View style={shift}><Svg width={r * 1.35} height={r * 1.35} viewBox="0 0 24 24"><Path d={DIGITS[Number(e.pupil[1])]} stroke="#15181C" strokeWidth={4.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg></Animated.View>
                  : <Animated.View style={[{ width: r * pw, height: r * ph, borderRadius: kind === 'slime' ? 0 : e.look === 'led' ? r * 0.35 : r, backgroundColor: dark }, shift]} />}
              {e.lid && mood !== 'happy' && <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: r * 0.95, borderTopLeftRadius: r, borderTopRightRadius: r, backgroundColor: mix(skin, light, 0.25), borderBottomWidth: Math.max(1, r * 0.16), borderColor: '#2A2F33' }} />}
            </Animated.View>
          );
        })}
      </Animated.View>
    </View>
  );
});
