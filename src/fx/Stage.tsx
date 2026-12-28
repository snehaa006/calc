/** Where a sum performs its number. Fills the screen, then folds back into the display with the answer. */
import React, { ReactNode, memo, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';
import { native } from './bus';
import { cheer, tick } from './tick';
import { Fly } from './film';
import { Colors, World, stageColors } from './World';
import { identities } from './identities';
import type { Pose } from './forge';
import { Actor, CUE, Plan, actorAt, answerAt, between, cameraAt, drive, lengthOf, out, planOf, twists } from './performance';
import { Act, endAct, home, stageStore } from '../state/stage';
import { evolve } from '../state/look';
import { useStore } from '../state/store';
import { PACKED, Sprite } from '../look/sprites';
import { stream } from '../look/genes';
import { contrast, mix, readable } from '../look/color';
import { InkContext, PACKS, Theme, ThemeContext, useTheme } from '../look/theme';
import { AXIS, MathView } from '../math/MathView';
import { Row, isTpl, span, toCells, toText } from '../math/cells';

export function StageHost({ w, h }: { w: number; h: number }) {
  const act = useStore(stageStore, (s) => s.act);
  return act ? <Stage key={act.key} act={act} w={w} h={h} /> : null;
}

const TAU = Math.PI * 2;
/** One performer: a character we can dress up, or a piece of maths too fancy to split. */
type Piece = { text: string | null; row: Row; op: boolean; units: number };
const SIMPLE = /^[\d.,+−×÷=!%()A-Za-z \-*/<>≤≥]$/;
function piecesOf(row: Row, t: Theme, skinOf: (i: number) => number): Piece[] {
  const each = row.map((c, i): Piece => {
    // Tiles and balls take more room than bare digits do.
    const skin = skinOf(i), least = skin === 1 ? 1 : skin === 4 ? 1.24 : 0, digit = t.font.digit + (skin === 2 || skin === 5 ? 0.13 : 0.08);
    if (isTpl(c)) return { text: null, row: [c], op: false, units: Math.max(1.2, span([c]) * 0.95) };
    const s = ({ '-': '−', '*': '×', '/': '÷' } as Record<string, string>)[c.c] ?? c.c;
    return { text: SIMPLE.test(s) ? s : null, row: [c], op: '+−×÷'.includes(s), units: Math.max(least, '.,'.includes(s) ? 0.42 : s.length * digit + ('+−×÷='.includes(s) ? 0.24 : 0)) };
  });
  if (each.length <= 13) return each;
  // Long sums move as whole numbers, and very long ones as one.
  const groups: Piece[] = [];
  for (const p of each) { const last = groups[groups.length - 1]; if (last?.text && p.text && !p.op && !last.op && p.text !== '=' && last.text !== '=') { last.text += p.text; last.row = [...last.row, ...p.row]; last.units += p.units; } else groups.push({ ...p }); }
  return groups.length <= 13 ? groups : [{ text: null, row, op: false, units: span(row) * 0.7 }];
}
/** Who wears what. A costume change dresses every digit differently. */
const dresser = (plan: Plan) => { const [c] = twists(plan, 'costumes', 1); return (i: number) => { const k = c === undefined ? plan.skin : (plan.skin + i * (1 + (c % 5))) % 6; return k === 3 && plan.skin !== 3 ? 5 : k; }; };
/** Middles of things laid side by side, centred on zero. */
function spread(units: number[], size: number): number[] { const all = units.reduce((a, b) => a + b, 0); let x = -all / 2; return units.map((u) => { const c = x + u / 2; x += u; return c * size; }); }

const Stage = memo(function Stage({ act, w, h }: { act: Act; w: number; h: number }) {
  const now = useTheme(), [t] = useState(act.theme ?? now);
  const [clock] = useState(() => new Animated.Value(0));
  const [from, setFrom] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let on = true;
    const flat = { x: 8, y: h * 0.06, w: w - 16, h: h * 0.4 }, go = (box: typeof flat) => { if (on) { on = false; setFrom(box.w > 20 && box.h > 20 ? box : flat); } };
    if (home.node) home.node.measureInWindow((x, y, bw, bh) => go({ x, y, w: bw, h: bh }));
    const late = setTimeout(() => go(flat), 60);
    return () => { on = false; clearTimeout(late); };
  }, [w, h]);
  useEffect(() => {
    if (!from) return;
    const long = lengthOf(planOf(act.number)), run = Animated.timing(clock, { toValue: 1, duration: long, easing: Easing.linear, useNativeDriver: native });
    run.start(({ finished }) => { if (finished) endAct(); });
    const at = (k: number, f: () => void) => setTimeout(f, long * k);
    const cues = [
      at(CUE.open, () => setOpen(true)), at(CUE.pull, () => tick()), at(CUE.hit, cheer),
      // While everything is covered, an endless look moves on. The number picks its other parent.
      at(CUE.land + 0.03, () => evolve(String(act.number))),
    ];
    return () => { run.stop(); cues.forEach(clearTimeout); };
  }, [from, clock, act.number]);
  if (!from) return null;
  return (
    <ThemeContext.Provider value={t}>
      <View testID="stage" pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 50 }]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><Scene act={act} t={t} clock={clock} from={from} w={w} h={h} /></View>
        {/* A tap skips ahead. Until the keys are out of sight it only covers the display, so fast typing still lands. */}
        <Pressable accessibilityRole="button" accessibilityLabel="Skip to the answer" onPress={endAct} style={open ? StyleSheet.absoluteFill : { position: 'absolute', left: from.x, top: from.y, width: from.w, height: from.h }} />
      </View>
    </ThemeContext.Provider>
  );
});

const Scene = memo(function Scene({ act, t, clock, from, w, h }: { act: Act; t: Theme; clock: Animated.Value; from: { x: number; y: number; w: number; h: number }; w: number; h: number }) {
  const [set] = useState(() => {
    const plan = planOf(act.number), r = stream(`scene${plan.id}`), C = stageColors(plan, t), d = r() < 0.5 ? 1 : -1, room = { R: Math.min(w * 0.39, 250), V: Math.min(h * 0.29, 270), d };
    const skin = dresser(plan), pieces = piecesOf(act.sum, t, skin), size = Math.min(92, (w * 0.86) / pieces.reduce((s, p) => s + p.units, 0)), spots = spread(pieces.map((p) => p.units), size), n = pieces.length;
    const actors = pieces.map((p, i): Actor => ({ i, n, k: n > 1 ? i / (n - 1) : 0.5, op: p.op || n === 1, home: spots[i], a: r(), b: r(), c: r() }));
    // Without an operator to star, the middle one does.
    if (!actors.some((a) => a.op)) actors[Math.floor(n / 2)].op = true;
    const lines = act.lines.filter((x) => x.length).slice(0, 3), split = lines.length === 1 && lines[0].length <= 12 && lines[0].every((c) => !isTpl(c));
    const answers = split ? piecesOf(lines[0], t, () => 2) : [], big = Math.min(168, (w * 0.84) / Math.max(1.6, answers.reduce((s, p) => s + p.units, 0))), at = spread(answers.map((p) => p.units), big);
    // Only tidy numbers get the fancy treatment, and never the sum they already typed.
    const typed = toText(act.sum), tidy = act.value !== null && isFinite(act.value) && String(act.value).length < 8, known = tidy ? identities(act.value!, r).filter((x) => { const c = toCells(x); return span(c) < 20 && c.some(isTpl) && toText(c) !== typed; })[0] : undefined;
    return { plan, C, d, skin, room, pieces, size, actors, lines, answers, big, at, also: known && toCells(known), camera: cameraAt(plan, d), dancers: actors.map((a) => actorAt(plan, a, room, { x: 0, y: from.y + from.h * 0.6 - h / 2 })), landers: answers.map((_, j) => answerAt(plan, { j, m: answers.length, home: at[j] }, { W: w, H: h, d })) };
  });
  const { plan, C } = set, D = Math.hypot(w, h) * 1.24, mid = { x: w / 2, y: h / 2 }, few = set.pieces.length <= 9, echoes = few ? plan.echo : 0;
  const [over] = twists(plan, 'world', 1), [again] = twists(plan, 'crash', 1), mirrors = few ? twists(plan, 'mirror', set.pieces.length <= 5 ? 2 : 1) : [], visits = twists(plan, 'visitors', 2);
  // It opens out of the display and folds back into it.
  const frame = (q: number): Pose => { const e = q < 0.5 ? out(between(q, 0, CUE.open)) : 1 - between(q, CUE.leave, 0.995) ** 2.4, k = (a: number, b: number) => a + (b - a) * e; return { x: k(from.x + from.w / 2 - w / 2, 0), y: k(from.y + from.h / 2 - h / 2, 0), sx: k(from.w / w, 1), sy: k(from.h / h, 1), o: q >= 0.999 ? 0 : 1 }; };
  // Short numbers get to start big.
  const roomy = Math.max(1, Math.min(1.75, (w * 0.95) / rollWidth(act.label, w).total));
  const words = toText(act.sum).length > 14 ? act.label : act.sum.every((c) => !isTpl(c)) ? act.sum.map((c) => ('c' in c ? ({ '-': '−', '*': '×', '/': '÷' } as Record<string, string>)[c.c] ?? c.c : '')).join('') : act.label;
  const asked: Row = act.sum.some((c) => !isTpl(c) && /[=<>≤≥]/.test(c.c)) ? act.sum : [...act.sum, { c: '=' }];
  const big = (row: Row, max: number) => Math.max(20, Math.min(max, (w * 0.86) / 0.62 / Math.max(1, span(row))));
  const quiet = (q: number) => ({ y: 26 * (1 - out(between(q, CUE.land - 0.06, CUE.land + 0.02))), o: between(q, CUE.land - 0.06, CUE.land) });
  return (
    <Fly clock={clock} at={frame} box={[w, h]} x={mid.x} y={mid.y} style={{ overflow: 'hidden', backgroundColor: C.bg }}>
      <Fly clock={clock} at={set.camera} box={[w, h]} x={mid.x} y={mid.y}>
        <View style={{ position: 'absolute', left: (w - D) / 2, top: (h - D) / 2, width: D, height: D }}><World plan={plan} clock={clock} D={D} w={w} h={h} C={C} t={t} words={words} />{over !== undefined && <View style={[StyleSheet.absoluteFill, { opacity: 0.5 }]}><World plan={{ ...plan, id: `${plan.id}+`, world: (plan.world + 1 + (over % 14)) % 15 }} clock={clock} D={D} w={w} h={h} C={C} t={t} words={words} /></View>}</View>
        {visits.map((v, i) => <Visitors key={`v${i}`} seed={`${plan.id}|${v}|${i}`} pack={v} clock={clock} w={w} h={h} C={C} />)}
        <Fly clock={clock} at={(q) => ({ o: 0.62 * between(q, CUE.hit, CUE.hit + 0.02) })} box={[D, D]} x={mid.x} y={mid.y} style={{ backgroundColor: C.bg }} />
        <Crash plan={plan} clock={clock} w={w} h={h} C={C} t={t} />
        {again !== undefined && <Crash plan={{ ...plan, id: `${plan.id}+`, impact: (plan.impact + 1 + (again % 8)) % 9 }} clock={clock} w={w} h={h} C={C} t={t} />}
        {mirrors.map((v, e) => set.pieces.map((p, i) => { const go = set.dancers[i], fx = (v + e) % 3 === 1 ? 1 : -1, fy = (v + e) % 3 === 0 ? 1 : -1; return <Fly key={`m${e}${i}`} clock={clock} at={(q) => { const x = go(q), far = between(q, CUE.open, CUE.open + 0.1); return { ...x, x: (x.x ?? 0) * (1 + (fx - 1) * far), y: (x.y ?? 0) * (1 + (fy - 1) * far), r: -(x.r ?? 0), s: (x.s ?? 1) * 0.8, o: q < CUE.open || q >= CUE.hit ? 0 : (x.o ?? 1) * 0.6 }; }} box={[p.units * set.size + 60, set.size * 2]} x={mid.x} y={mid.y}><Costume p={p} i={i + 1} size={set.size} skin={set.skin(i)} C={C} t={t} /></Fly>; }))}
        {Array.from({ length: echoes }, (_, e) => set.pieces.map((p, i) => { const lag = 0.022 * (echoes - e), go = set.dancers[i]; return <Fly key={`e${e}${i}`} clock={clock} at={(q) => { const x = go(Math.max(0, q - lag)); return { ...x, o: q < CUE.open || q >= CUE.hit ? 0 : (x.o ?? 1) * (0.16 + 0.16 * e) }; }} box={[p.units * set.size + 40, set.size * 1.7]} x={mid.x} y={mid.y}><Costume p={p} i={i} size={set.size} skin={0} C={C} t={t} ghost /></Fly>; }))}
        {set.pieces.map((p, i) => <Fly key={i} clock={clock} at={set.dancers[i]} box={[p.units * set.size + 60, set.size * 2]} x={mid.x} y={mid.y}><Costume p={p} i={i} size={set.size} skin={set.skin(i)} C={C} t={t} /></Fly>)}
        {set.answers.map((p, j) => <Fly key={`a${j}`} clock={clock} at={set.landers[j]} box={[p.units * set.big + 80, set.big * 1.8]} x={mid.x} y={mid.y}><Costume p={p} i={0} size={set.big} skin={plan.skin === 1 || plan.skin === 4 ? 2 : plan.skin} C={C} t={t} star /></Fly>)}
        {!set.answers.length && <Fly clock={clock} at={answerAt(plan, { j: 0, m: 1, home: 0 }, { W: w, H: h, d: set.d })} box={[w * 0.94, h * 0.6]} x={mid.x} y={mid.y}><View style={{ backgroundColor: C.ink, borderRadius: 22, paddingVertical: 18, paddingHorizontal: 20, alignItems: 'center', gap: 12, maxWidth: w * 0.92 }}>
          <InkContext.Provider value={{ ink: C.bg, dim: C.bg }}>{set.lines.map((l, i) => <View key={i} style={{ flexDirection: 'row' }}><MathView row={l} size={big(l, 56)} color={C.bg} /></View>)}</InkContext.Provider>
          {act.note ? <Text style={{ color: C.bg, fontFamily: t.font.bold, fontSize: 22 * t.font.scale, textAlign: 'center' }}>{act.note}</Text> : null}
        </View></Fly>}
      </Fly>
      {act.caption ? <Fly clock={clock} at={quiet} box={[w, 60]} x={mid.x} y={mid.y + Math.min(h * 0.28, set.big * 0.9 + 60)}><Plate C={C}><Text style={{ color: C.bg, fontFamily: t.font.medium, fontSize: 19 * t.font.scale }}>{act.caption}</Text></Plate></Fly> : set.lines.length > 0 && <Fly clock={clock} at={quiet} box={[w, 60]} x={mid.x} y={mid.y - Math.min(h * 0.26, set.big * 0.9 + 60)}><Plate C={C}><MathView row={asked} size={big(asked, 26)} color={C.bg} /></Plate></Fly>}
      {set.also && <Fly clock={clock} at={(q) => ({ ...quiet(q - 0.03), y: -(quiet(q - 0.03).y) })} box={[w, 90]} x={mid.x} y={mid.y + Math.min(h * 0.28, set.big * 0.9 + 70)}><Plate C={C}><Text allowFontScaling={false} style={{ color: C.bg, fontFamily: t.font.medium, fontSize: 15 * t.font.scale, marginRight: 8 }}>also known as</Text><MathView row={set.also} size={21} color={C.bg} /></Plate></Fly>}
      <Fly clock={clock} at={(q) => { const e = out(between(q, 0.09, 0.17)); return { y: h * 0.27 * (1 - e), s: 1 + (roomy - 1) * (1 - e), o: between(q, 0.01, 0.04) }; }} box={[w, 60]} x={mid.x} y={Math.max(46, h * 0.085)}><Rolling label={act.label} C={C} t={t} w={w} /></Fly>
      <Fly clock={clock} at={(q) => ({ o: q < CUE.hit - 0.004 ? 0 : 0.92 * (1 - between(q, CUE.hit + 0.01, CUE.hit + 0.075)) })} box={[w, h]} x={mid.x} y={mid.y} style={{ backgroundColor: plan.palette === 4 || plan.palette === 5 ? C.b : '#FFFFFF' }} />
    </Fly>
  );
});

const Plate = ({ children, C }: { children: ReactNode; C: Colors }) => <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.ink, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 5 }}>{children}</View>;

const partOf = (c: string) => (/\d/.test(c) ? 0.7 : c === '…' ? 1 : 0.32);
function rollWidth(label: string, w: number) { const units = [...label].reduce((s, c) => s + partOf(c), 0), size = Math.min(25, (w * 0.84) / units); return { size, total: units * size + 34 }; }
/** The number, still being drawn when the stage opens. Digits settle from the left. */
function Rolling({ label, C, t, w }: { label: string; C: Colors; t: Theme; w: number }) {
  const [n, setN] = useState(0), { size } = rollWidth(label, w);
  useEffect(() => { const beat = setInterval(() => setN((x) => { if (x > 11) clearInterval(beat); return x + 1; }), 42); return () => clearInterval(beat); }, []);
  const text = [...label].map((c, i) => (/\d/.test(c) && i / label.length > (n - 3) / 8 ? String((Number(c) * 7 + n * 3 + i * 5) % 10) : c));
  return <View testID="show-number" accessibilityLabel={`Number ${label}`} style={{ flexDirection: 'row', backgroundColor: C.ink, borderRadius: 30, paddingHorizontal: 16, paddingVertical: 5 }}>{text.map((c, i) => <Text key={i} allowFontScaling={false} style={{ width: partOf(c) * size, textAlign: 'center', color: C.bg, fontFamily: t.font.bold, fontSize: size * t.font.scale, lineHeight: size * 1.35, includeFontPadding: false }}>{c}</Text>)}</View>;
}

/** What a digit wears: plain, a tile, carved in 3D, neon, a ball or a sticker. */
function Costume({ p, i, size, skin, C, t, ghost, star }: { p: Piece; i: number; size: number; skin: number; C: Colors; t: Theme; ghost?: boolean; star?: boolean }) {
  const tint = star ? C.ink : [C.a, C.b, C.c][i % 3], f = t.font, lacking = !!p.text && [...p.text].some((c) => f.lacks.includes(c) && c !== '−');
  const word = (color: string, at?: { x: number; y: number }, key?: number, extra?: object) => <Text key={key} allowFontScaling={false} style={[{ color, paddingHorizontal: size * 0.14, fontFamily: lacking ? undefined : f.bold, fontWeight: lacking ? '800' : undefined, fontSize: size * (lacking ? 1 : f.scale), includeFontPadding: false, top: lacking ? 0 : (AXIS - f.base * f.scale) * size }, at && { position: 'absolute', marginLeft: at.x, marginTop: at.y, transform: [{ translateX: at.x }, { translateY: at.y }] }, extra]}>{f.lacks.includes('−') ? p.text!.replace('−', '–') : p.text}</Text>;
  const pad = p.text === null || (p.text.length > 1 && skin !== 1) ? size * 0.16 : 0, faceOn = readable(tint);
  // Maths with its own lines and bars is drawn on a card, whatever everyone else is wearing.
  if (p.text === null) return ghost ? null : <View style={{ flexDirection: 'row', backgroundColor: tint, borderRadius: size * 0.2, paddingHorizontal: pad, paddingVertical: size * 0.1, borderWidth: 2.5, borderColor: mix(tint, '#000000', 0.35) }}><MathView row={p.row} size={size * 0.86} color={faceOn} /></View>;
  if (ghost) return word(tint);
  switch (skin) {
    case 1: return <View style={{ minWidth: size * 0.9, height: size * 1.12, paddingHorizontal: size * 0.1, borderRadius: size * 0.2, alignItems: 'center', justifyContent: 'center', backgroundColor: tint, borderWidth: size * 0.05, borderColor: mix(tint, '#FFFFFF', 0.45), borderBottomColor: mix(tint, '#000000', 0.35), borderRightColor: mix(tint, '#000000', 0.2) }}>{word(faceOn)}</View>;
    case 2: { const depth = Math.max(3, Math.round(size / 13)), side = mix(star ? C.a : tint, '#000000', 0.45); return <View style={{ alignItems: 'center', justifyContent: 'center' }}>{Array.from({ length: 5 }, (_, k) => { const q = ((5 - k) / 5) * depth; return word(side, { x: q / 1, y: q / 1 }, k); })}{word(star ? C.ink : tint)}</View>; }
    case 3: return word(star ? '#FFFFFF' : mix(tint, '#FFFFFF', 0.45), undefined, undefined, { textShadowColor: star ? C.a : tint, textShadowRadius: size * 0.42, textShadowOffset: { width: 0, height: 0 } });
    case 4: return <View style={{ minWidth: size * 1.16, height: size * 1.16, paddingHorizontal: pad, borderRadius: size, alignItems: 'center', justifyContent: 'center', backgroundColor: tint }}><View style={{ position: 'absolute', left: '20%', top: '11%', width: '34%', height: '17%', borderRadius: size, backgroundColor: '#FFFFFF', opacity: 0.55 }} />{word(faceOn)}</View>;
    case 5: { const k = Math.max(2.5, size * 0.055); return <View style={{ alignItems: 'center', justifyContent: 'center' }}>{[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1.5], [0, -1.4]].map(([x, y], q) => word(star ? C.a : '#FFFFFF', { x: x * k, y: y * k }, q))}{word(star ? readable(C.a) : contrastWithWhite(tint))}</View>; }
    default: return word(tint === C.bg ? C.ink : tint, undefined, undefined, { textShadowColor: mix(C.bg, '#000000', 0.55), textShadowRadius: 0.5, textShadowOffset: { width: size * 0.06, height: size * 0.06 } });
  }
}
const contrastWithWhite = (c: string) => readable('#FFFFFF', c, 3);

/** Uninvited guests, drifting about on curves nobody drew. The crash blows them away. */
const Visitors = memo(function Visitors({ seed, pack, clock, w, h, C }: { seed: string; pack: number; clock: Animated.Value; w: number; h: number; C: Colors }) {
  const [guests] = useState(() => {
    const r = stream(seed), art = PACKED[PACKS[pack % PACKS.length]].art;
    return Array.from({ length: 7 }, (_, i) => { const z = 34 + r() * 40, f = [0, 0, 0, 0].map(() => 1 + r() * 3.4), o = [0, 0, 0, 0].map(() => r() * TAU), away = r() * TAU; return <Fly key={i} clock={clock} at={(q) => { const p = drive(q) * 2.6, gone = out(between(q, CUE.hit, CUE.hit + 0.2)) * w; return { x: w * 0.44 * (0.7 * Math.sin(f[0] * p + o[0]) + 0.3 * Math.sin(f[1] * p * 2 + o[1])) + Math.cos(away) * gone, y: h * 0.42 * (0.7 * Math.sin(f[2] * p + o[2]) + 0.3 * Math.sin(f[3] * p * 2 + o[3])) + Math.sin(away) * gone, r: 200 * Math.sin(p * f[1] * 0.5 + o[1]), s: 0.8 + 0.3 * Math.sin(p * 5 + o[2]), o: between(q, CUE.open, CUE.open + 0.05) * (1 - between(q, CUE.hit + 0.05, CUE.hit + 0.2)) }; }} box={[z, z]} x={w / 2} y={h / 2}><Sprite name={art[i % art.length]} size={z} a={[C.a, C.b, C.c][i % 3]} b={[C.b, C.c, C.a][i % 3]} ink={mix(C.bg, '#000000', 0.5)} /></Fly>; });
  });
  return <>{guests}</>;
});

/** The moment everything meets. */
const Crash = memo(function Crash({ plan, clock, w, h, C, t }: { plan: Plan; clock: Animated.Value; w: number; h: number; C: Colors; t: Theme }) {
  const [parts] = useState(() => {
    const r = stream(`crash${plan.id}`), x = w / 2, y = h / 2, S = Math.min(w, h), tints = [C.a, C.b, C.c, C.ink], far = Math.hypot(w, h) * 0.6, many = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
    const after = (q: number, wait = 0, long = 0.3) => between(q, CUE.hit + wait, CUE.hit + wait + long);
    const throwOut = (n: number, draw: (i: number, z: number) => ReactNode, size: () => number, heavy = 0.5) => many(n, (i) => { const a = (i / n) * TAU + r() * 0.5, d = far * (0.45 + r() * 0.75), turn = (r() - 0.5) * 1400, z = size(); return <Fly key={i} clock={clock} at={(q) => { const k = after(q, 0, 0.34), e = out(k); return { x: Math.cos(a) * d * e, y: Math.sin(a) * d * e + heavy * h * k * k, r: turn * e, s: k > 0 ? 1 : 0.01, o: k > 0 ? 1 - between(k, 0.7, 1) : 0 }; }} box={[z * 1.6, z * 1.6]} x={x} y={y}>{draw(i, z)}</Fly>; });
    const ringsOf = (n: number) => many(n, (i) => <Fly key={`o${i}`} clock={clock} at={(q) => { const k = after(q, i * 0.028, 0.2); return { s: 0.04 + 2.3 * out(k), o: k > 0 ? 1 - k : 0 }; }} box={[S, S]} x={x} y={y} style={{ borderRadius: S, borderWidth: 26 - i * 5, borderColor: tints[i % 4] }} />);
    const digit = (i: number, z: number) => <Text allowFontScaling={false} style={{ color: tints[i % 3], fontFamily: t.font.bold, fontSize: z * t.font.scale }}>{plan.id[i % 7]}</Text>;
    switch (plan.impact) {
      case 0: return ringsOf(5);
      case 1: return <>{ringsOf(1)}{throwOut(26, (i, z) => <View style={{ width: z, height: z * (i % 3 ? 0.5 : 1), borderRadius: i % 4 ? 3 : z, backgroundColor: tints[i % 4] }} />, () => 12 + r() * 16)}</>;
      case 2: { const n = 10 + Math.floor(r() * 10), pts = Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * TAU, q = i % 2 ? 52 : 100; return `${(q * Math.cos(a)).toFixed(1)},${(q * Math.sin(a)).toFixed(1)}`; }).join(' '); return many(3, (i) => <Fly key={i} clock={clock} at={(q) => { const k = after(q, i * 0.02, 0.16); return { s: 0.02 + (1.5 - i * 0.32) * out(k) + 0.04 * Math.sin(q * 60) * between(k, 0.9, 1), r: 60 * out(k) + i * 12 + 40 * after(q, 0, 0.4), o: k > 0 ? 1 : 0 }; }} box={[S, S]} x={x} y={y}><Svg width={S} height={S} viewBox="-100 -100 200 200"><Polygon points={pts} fill={[C.a, C.b, C.bg][i]} /></Svg></Fly>); }
      case 3: { const lobes = 11 + Math.floor(r() * 5), blob = `M${Array.from({ length: lobes * 8 }, (_, i) => { const a = (i / (lobes * 8)) * TAU, q = 58 + 30 * Math.max(0, Math.sin(a * lobes + r() * 0.1)) ** 2 * (0.5 + ((Math.floor((i / 8)) * 37) % 10) / 12); return `${(q * Math.cos(a)).toFixed(1)} ${(q * Math.sin(a)).toFixed(1)}`; }).join('L')}Z`; return <>{throwOut(14, (i, z) => <View style={{ width: z, height: z, borderRadius: z, backgroundColor: C.a }} />, () => 10 + r() * 26, 0.7)}<Fly clock={clock} at={(q) => { const k = after(q, 0, 0.12); return { s: 0.02 + 1.35 * (k < 0.6 ? (k / 0.6) * 1.15 : 1.15 - 0.15 * between(k, 0.6, 1)), r: 20 * k, o: k > 0 ? 1 : 0 }; }} box={[S, S]} x={x} y={y}><Svg width={S} height={S} viewBox="-100 -100 200 200"><Path d={blob} fill={[0.75, 0.6, 0.45, 0.3, 0.18].map((k) => mix(C.bg, C.a, k)).find((x) => contrast(x, C.ink) >= 4.5) ?? C.bg} /></Svg></Fly></>; }
      case 4: return <>{ringsOf(2)}{many(4, (i) => { let px = 50, d = 'M50 0'; for (let k = 1; k <= 9; k++) { px = Math.max(8, Math.min(92, px + (r() - 0.5) * 62)); d += `L${px.toFixed(0)} ${k * 22}`; } const lean = (i / 4) * 360 + r() * 50; return <Fly key={i} clock={clock} at={(q) => { const k = after(q, i * 0.022, 0.15); return { r: lean, o: k > 0 && k < 1 ? (k < 0.25 ? 1 : k < 0.4 ? 0.35 : 1 - between(k, 0.55, 1)) : 0, s: 1 + 0.2 * k }; }} box={[h * 0.5, h * 1.15]} x={x} y={y}><Svg width={h * 0.5} height={h * 1.15} viewBox="0 0 100 200" preserveAspectRatio="none"><Path d={d} stroke={tints[i % 3]} strokeWidth={5} fill="none" strokeLinejoin="round" /><Path d={d} stroke="#FFFFFF" strokeWidth={1.8} fill="none" strokeLinejoin="round" /></Svg></Fly>; })}</>;
      case 5: { const cracks = Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * TAU + r() * 0.3; let d = 'M0 0', q = 0, b = a; while (q < 140) { q += 14 + r() * 26; b = a + (r() - 0.5) * 0.26; d += `L${(q * Math.cos(b)).toFixed(1)} ${(q * Math.sin(b)).toFixed(1)}`; } return d; }).join('') + [30, 62, 98].map((q) => `M${Array.from({ length: 14 }, (_, i) => { const a = (i / 13) * TAU, z = q * (0.86 + r() * 0.28); return `${(z * Math.cos(a)).toFixed(1)} ${(z * Math.sin(a)).toFixed(1)}`; }).join('L')}`).join(''), Z = Math.hypot(w, h); return <>{throwOut(12, (i, z) => <Svg width={z} height={z} viewBox="0 0 10 10"><Polygon points={`${1 + r() * 3},0 10,${3 + r() * 5} ${2 + r() * 4},10`} fill={mix(tints[i % 3], '#FFFFFF', 0.4)} /></Svg>, () => 22 + r() * 40, 0.8)}<Fly clock={clock} at={(q) => { const k = after(q, 0, 0.03); return { s: 0.7 + 0.3 * k, o: k > 0 ? 0.9 - 0.55 * after(q, 0.05, 0.2) : 0 }; }} box={[Z, Z]} x={x} y={y}><Svg width={Z} height={Z} viewBox="-100 -100 200 200"><Path d={cracks} stroke={C.ink} strokeWidth={0.9} fill="none" /></Svg></Fly></>; }
      case 6: { const art = PACKED[t.pack].art; return <>{ringsOf(2)}{throwOut(18, (i, z) => <Sprite name={art[i % art.length]} size={z} a={tints[i % 3]} b={tints[(i + 1) % 3]} ink={mix(C.bg, '#000000', 0.5)} />, () => 30 + r() * 44, 0.35)}</>; }
      case 7: return <>{ringsOf(1)}{throwOut(21, digit, () => 28 + r() * 46, 0.45)}</>;
      default: { const n = 6, rows = Math.ceil((h / w) * n), z = Math.max(w / n, h / rows); return many(n * rows, (i) => { const cx = ((i % n) + 0.5) * (w / n), cy = (Math.floor(i / n) + 0.5) * (h / rows), wait = (Math.hypot(cx - x, cy - y) / Math.hypot(w, h)) * 0.17; return (i * 7 + plan.n) % 3 === 0 ? null : <Fly key={i} clock={clock} at={(q) => { const k = after(q, wait, 0.1); return { s: k <= 0 || k >= 1 ? 0.01 : Math.sin(k * Math.PI), o: k <= 0 || k >= 1 ? 0 : 1, r: 90 * k }; }} box={[z, z]} x={cx} y={cy} style={{ backgroundColor: tints[i % 3] }} />; }); }
    }
  });
  return <>{parts}</>;
});
