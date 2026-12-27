import React, { ReactNode, memo, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AXIS, MathView } from '../math/MathView';
import { toText } from '../math/cells';
import { Icon } from '../look/sprites';
import { KeyLook, RHYTHMS, Theme, useTheme } from '../look/theme';
import { DRAWN, keyPath } from '../look/shapes';
import { isDark } from '../look/color';
import { stream } from '../look/genes';
import { bus } from '../fx/bus';
import { MOVES, play, seatOf, useChannels } from '../fx/moves';
import { makeBoard, makeMove } from '../fx/forge';
import { direct } from '../state/deal';
import { chaosNow } from '../state/look';
import { tick } from '../fx/tick';
import type { Face, KeyDef, Look } from './keys';

type Props = { def: KeyDef; h: number; shifted: boolean; look?: Look; size?: number; gx: number; gy: number; width: number; onPress: (def: KeyDef, useAlt: boolean) => void };

/** Lets the hardware keyboard set off the same animation as a tap. */
export const performers = new Map<string, () => void>();

/** One keycap. Every key in the app goes through here, so every effect does too. */
export const Key = memo(function Key({ def, h, shifted, look, size, gx, gy, width, onPress }: Props) {
  const t = useTheme();
  const ch = useChannels();
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const repeat = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const useAlt = shifted && !!def.alt;
  const shown = useAlt ? def.alt! : def;
  const c = t.keys[look ?? def.look ?? 'fn'];
  const small = def.look === undefined;
  const S = size ?? (small ? Math.min(17, h * 0.42) : h * 0.46);
  const label = labelOf(shown.face);

  const perform = () => {
    const roll = direct(chaosNow());
    ch.reset();
    if (roll.move !== null) { const r = stream(roll.seed), beat = RHYTHMS[t.rhythm]; play(ch, makeMove(roll.move, r, beat.time, beat.spring)).start(); } else if (roll.board === null) MOVES.press(ch, Math.random).start();
    box.current?.measureInWindow((x, y, w, kh) => {
      const from = { id: def.say, x: x + w / 2, y: y + kh / 2, w, h: kh, gx, gy, label, color: c.face };
      bus.emit('press', from);
      if (roll.board !== null) bus.emit('board', { n: roll.board, from, seed: roll.seed });
      const burst = (kind: string, seed: number) => bus.emit('burst', { kind, x: from.x, y: from.y, w, label, color: c.face, seed });
      if (roll.burst) burst(roll.burst, roll.seed);
      if (roll.second) burst(roll.second, roll.seed + 1);
      if (roll.cameo) bus.emit('cameo', { seed: roll.seed });
    });
  };
  const show = useRef(perform);
  useEffect(() => { show.current = perform; });
  useEffect(() => {
    const go = () => show.current();
    performers.set(def.say, go);
    const off = bus.on('board', (b) => {
      const seat = seatOf(b.from, gx, gy, width);
      ch.reset();
      const m = makeBoard(b.n, seat, b.seed, stream(`${b.seed}${def.say}`));
      play(ch, m, m.delay).start();
    });
    return () => { off(); if (performers.get(def.say) === go) performers.delete(def.say); };
  }, [ch, def.say, gx, gy, width]);

  const stop = () => { clearInterval(repeat.current); repeat.current = undefined; };
  useEffect(() => stop, []);
  const fire = (alt: boolean) => { tick(); onPress(def, alt); show.current(); };
  return (
    <Pressable
      ref={box} testID={`key-${def.say}`} accessibilityRole="button" accessibilityLabel={shown.say} style={styles.hit}
      onPress={() => fire(useAlt)}
      delayLongPress={350}
      onLongPress={def.act.do === 'del' ? () => { fire(false); repeat.current = setInterval(() => onPress(def, false), 70); } : def.alt ? () => fire(true) : undefined}
      onPressOut={stop}
    >
      {({ pressed }) => (
        // The artwork flies about; the tap area underneath never moves, so the right key always answers.
        <Animated.View pointerEvents="none" style={ch.style}>
          <Cap t={t} c={c} h={h} pressed={pressed} id={def.say} big={!small}><Label face={shown.face} s={S} color={useAlt ? c.alt : c.ink} t={t} small={small} /></Cap>
        </Animated.View>
      )}
    </Pressable>
  );
});

function labelOf(face: Face): string {
  if (typeof face === 'string') return face;
  if ('icon' in face) return ({ left: '‹', right: '›', enter: '=', down: '⌄' } as Record<string, string>)[face.icon] ?? '';
  const s = toText(face).replace(/[()^]/g, '');
  return s.length > 4 ? ({ sqrtx: '√', 'a/b': '/' } as Record<string, string>)[s] ?? s.slice(0, 2) : s;
}

export function Label({ face, s, color, t, small }: { face: Face; s: number; color: string; t: Theme; small: boolean }) {
  if (typeof face !== 'string') return 'icon' in face ? <View><Icon name={face.icon} size={s * 1.15} color={color} /></View> : <MathView row={face} size={s} color={color} />;
  const fit = small ? s : face.length > 3 ? s * 0.62 : face.length === 3 ? s * 0.72 : '+−×÷='.includes(face) ? s * (t.font.signs ?? 1) : s;
  const borrowed = [...face].some((q) => t.font.lacks.includes(q) && q !== '−');
  const big = !small ? t.font.key : undefined, k = borrowed ? 1 : big?.scale ?? t.font.scale, base = big?.base ?? t.font.base;
  return <Text allowFontScaling={false} selectable={false} numberOfLines={1} style={{ color, fontSize: fit * k, top: borrowed ? 0 : (AXIS - base * k) * fit, includeFontPadding: false, paddingHorizontal: small ? 1 : 3, fontFamily: borrowed ? undefined : big?.family ?? t.font.medium }}>{big || t.font.lacks.includes('−') ? face.replace('−', '–') : face}</Text>;
}

type CapProps = { t: Theme; c: KeyLook; h: number; pressed: boolean; id: string; big: boolean; children: ReactNode };
/** The keycap itself, in whichever shape the look calls for. */
export function Cap({ t, c, h, pressed, id, big, children }: CapProps) {
  const middle: ViewStyle = { alignItems: 'center', justifyContent: 'center' };
  const down = pressed ? 2.5 : 0;
  const r = stream(id), wob = (n: number) => n * (0.6 + r() * 0.8);
  children = <><Finish t={t} c={c} h={h} big={big} id={id} />{children}</>;
  if (DRAWN.includes(t.shape)) {
    const d = keyPath(t.shape, t.cut, id), skin = (fill: string, height: number) => <Svg width="100%" height={height} viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={d} fill={fill} />{t.finish === 'ring' && <Path d={d} fill="none" stroke={c.ink} strokeOpacity={0.45} strokeWidth={3} transform="translate(8 8) scale(0.84)" />}</Svg>;
    return (
      <View style={{ height: h }}>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h - 3 }}>{skin(c.edge, h - 3)}</View>
        <View style={[middle, { height: h - 3, transform: [{ translateY: down }] }]}><View style={StyleSheet.absoluteFill}>{skin(c.face, h - 3)}</View>{children}</View>
      </View>
    );
  }
  switch (t.shape) {
    case 'comic': {
      const line = big ? 2.5 : 2;
      return <View style={{ height: h }}><View style={{ position: 'absolute', left: 3, top: 3, right: 0, height: h - 3, borderRadius: 7, backgroundColor: t.outline }} /><View style={[middle, { marginRight: 3, height: h - 3, borderRadius: 7, backgroundColor: c.face, borderWidth: line, borderColor: t.outline, transform: [{ translateX: down }, { translateY: down }] }]}>{children}</View></View>;
    }
    case 'sketch': {
      const line = big ? 2.6 : 2, radii = { borderTopLeftRadius: wob(9), borderTopRightRadius: wob(12), borderBottomLeftRadius: wob(12), borderBottomRightRadius: wob(9) };
      return <View style={{ height: h, transform: [{ rotate: `${(r() * 4 - 2).toFixed(1)}deg` }] }}><View style={[radii, { position: 'absolute', left: 3, top: 4, right: 0, height: h - 4, backgroundColor: c.edge, borderWidth: line, borderColor: t.outline }]} /><View style={[middle, radii, { marginRight: 4, height: h - 5, backgroundColor: c.face, borderWidth: line, borderColor: t.outline, transform: [{ translateX: down }, { translateY: down }] }]}>{children}</View></View>;
    }
    case 'chalk': {
      const solid = c.face !== t.body;
      return <View style={[middle, { height: h, borderWidth: 2, borderStyle: big || solid ? 'solid' : 'dashed', borderColor: solid ? c.face : c.ink, backgroundColor: solid || pressed ? (solid ? c.face : '#3A4449') : t.body, borderTopLeftRadius: wob(10), borderTopRightRadius: wob(6), borderBottomLeftRadius: wob(6), borderBottomRightRadius: wob(12), transform: [{ rotate: `${(r() * 1.6 - 0.8).toFixed(1)}deg` }, { scale: pressed ? 0.95 : 1 }] }]}>{children}</View>;
    }
    case 'pixel': {
      const u = big ? 4 : 3;
      return (
        <View style={{ height: h, transform: [{ translateY: down }] }}>
          <View style={{ position: 'absolute', left: u, right: u, top: 0, bottom: 0, backgroundColor: t.outline }} /><View style={{ position: 'absolute', left: 0, right: 0, top: u, bottom: u, backgroundColor: t.outline }} />
          <View style={{ position: 'absolute', left: u, right: u, top: u, bottom: u, backgroundColor: c.edge }} />
          <View style={[middle, { position: 'absolute', left: u, right: u, top: u, bottom: u * 2, backgroundColor: c.face }]}><View style={{ position: 'absolute', left: u * 0.6, top: u * 0.6, width: u * 2, height: u * 0.8, backgroundColor: '#FFFFFF', opacity: 0.6 }} />{children}</View>
        </View>
      );
    }
    case 'plate': return (
      <View style={{ height: h, borderRadius: 7, backgroundColor: c.edge }}>
        <View style={[middle, { height: h - 3, borderRadius: 7, backgroundColor: c.face, borderTopWidth: 1.5, borderLeftWidth: 1, borderColor: 'rgba(255,255,255,0.55)', transform: [{ translateY: down }] }]}>
          {big && [{ left: 5, top: 4 }, { right: 5, top: 4 }, { left: 5, bottom: 4 }, { right: 5, bottom: 4 }].map((p, i) => <View key={i} style={[p, { position: 'absolute', width: 4, height: 4, borderRadius: 2, backgroundColor: c.edge }]} />)}{children}
        </View>
      </View>
    );
    case 'bubble': return (
      <View style={{ height: h, borderRadius: h, backgroundColor: c.edge }}>
        <View style={[middle, { height: h - 4, borderRadius: h, backgroundColor: c.face, transform: [{ translateY: down }] }]}><View style={{ position: 'absolute', left: '18%', top: 4, width: '30%', height: h * 0.13, borderRadius: h, backgroundColor: '#FFFFFF', opacity: 0.45 }} />{children}</View>
      </View>
    );
    case 'ticket': return (
      <View style={{ height: h, borderRadius: 5, backgroundColor: c.edge, overflow: 'hidden' }}>
        <View style={[middle, { height: h - 3, borderRadius: 5, backgroundColor: c.face, transform: [{ translateY: down }] }]}>{children}</View>
        {[{ left: -5 }, { right: -5 }].map((p, i) => <View key={i} style={[p, { position: 'absolute', top: h / 2 - 6, width: 10, height: 10, borderRadius: 5, backgroundColor: t.body }]} />)}
      </View>
    );
    default: {
      const R = Math.min(12, h * 0.24), radii: ViewStyle = t.shape === 'pill' ? { borderRadius: h / 2 } : t.shape === 'leaf' ? { borderTopLeftRadius: h * 0.48, borderBottomRightRadius: h * 0.48, borderTopRightRadius: 5, borderBottomLeftRadius: 5 } : { borderRadius: R };
      return <View style={[radii, { height: h, backgroundColor: c.edge }]}><View style={[middle, radii, { height: h - 3, backgroundColor: c.face, overflow: 'hidden', transform: [{ translateY: down }] }]}>{children}</View></View>;
    }
  }
}
/** What the maker did to the plastic. Kept to the edges, clear of the lettering. */
function Finish({ t, c, h, big, id }: { t: Theme; c: KeyLook; h: number; big: boolean; id: string }) {
  if (t.finish === 'plain') return null;
  const drawn = DRAWN.includes(t.shape), tight = t.shape === 'pill' || t.shape === 'bubble' || drawn, round = Math.min(9, h * 0.18), dark = isDark(c.face);
  const at = (style: ViewStyle) => <View style={[{ position: 'absolute' }, style]} />;
  switch (t.finish) {
    case 'gloss': return at({ left: tight ? '20%' : 5, right: tight ? '20%' : 5, top: 3, height: h * 0.15, borderRadius: h, backgroundColor: '#FFFFFF', opacity: dark ? 0.28 : 0.6 });
    case 'stripe': return !big ? null : at({ left: tight ? '30%' : '22%', right: tight ? '30%' : '22%', bottom: h * 0.08, height: Math.max(2, h * 0.055), borderRadius: h, backgroundColor: c.alt });
    case 'studs': return <>{(tight ? [{ left: '14%', top: '46%' }, { right: '14%', top: '46%' }] : [{ left: 5, top: 5 }, { right: 5, top: 5 }, { left: 5, bottom: 5 }, { right: 5, bottom: 5 }]).map((p, i) => <View key={i} style={[p as ViewStyle, { position: 'absolute', width: big ? 5 : 3.5, height: big ? 5 : 3.5, borderRadius: 3, backgroundColor: c.edge }]} />)}</>;
    case 'ring': return drawn ? null : at({ left: 3.5, right: 3.5, top: 3.5, bottom: 3.5, borderRadius: tight ? h : round, borderWidth: 1.4, borderColor: c.ink, opacity: 0.4 });
    default: { const r = stream(`${id}shade`)(); return at({ left: tight ? '24%' : 4, right: tight ? '24%' : 4, bottom: h * 0.05, height: h * (0.07 + r * 0.04), borderRadius: h, backgroundColor: '#000000', opacity: dark ? 0.3 : 0.12 }); }
  }
}
const styles = StyleSheet.create({ hit: { flex: 1 } });
