/** The abacus itself. Beads glide to wherever the numbers say they should be, and can be tapped. */
import React, { memo, useEffect, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BEADS, Kind, Rod } from './abacus';
import { Theme, useTheme } from '../look/theme';
import { contrast, mix, readable } from '../look/color';
import { native } from '../fx/bus';
import { tick } from '../fx/tick';

const Bead = memo(function Bead({ y, on, w, h, kind, t, label, onPress }: { y: number; on: boolean; w: number; h: number; kind: Kind; t: Theme; label: string; onPress?: () => void }) {
  const [at] = useState(() => new Animated.Value(y));
  useEffect(() => { Animated.spring(at, { toValue: y, friction: 8, tension: 130, useNativeDriver: native }).start(); }, [at, y]);
  const chalk = t.shape === 'chalk', own = mix(t.keys.op.face, t.lcd, 0.15);
  // Resting beads fall back to wood where the look's own colour would melt into the display.
  const fill = on ? (chalk ? t.keys.op.ink : t.keys.wipe.face) : chalk ? '#8A5A34' : contrast(own, t.lcd) < 1.6 ? '#C08F56' : own, edge = mix(fill, '#000000', 0.35), shine = mix(fill, '#FFFFFF', 0.35);
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transform: [{ translateY: at }] }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} disabled={!onPress} onPress={() => { tick(true); onPress?.(); }} style={{ width: w, height: h }}>
        <Svg width={w} height={h} viewBox="0 0 40 24" preserveAspectRatio="none">
          {kind === 'soroban' ? <><Path d="M14 1h12L39 12 26 23H14L1 12z" fill={fill} stroke={edge} strokeWidth={1.4} strokeLinejoin="round" /><Path d="M14.5 3h11l8.500 7.500h-28z" fill={shine} opacity={0.55} /></> : <><Path d="M12 1h16a11 11 0 0 1 0 22H12a11 11 0 0 1 0-22z" fill={fill} stroke={edge} strokeWidth={1.4} /><Path d="M12 4h16q7 0 8 5H4q1-5 8-5z" fill={shine} opacity={0.5} /></>}
        </Svg>
      </Pressable>
    </Animated.View>
  );
});

export function Abacus({ rods, kind = 'soroban', w, hot = -1, numbers = true, onTap }: { rods: Rod[]; kind?: Kind; w: number; hot?: number; numbers?: boolean; onTap?: (rod: number, part: 'h' | 'e', index: number) => void }) {
  const t = useTheme(), { h: H, e: E } = BEADS[kind];
  const cw = (w - 28) / rods.length, bh = kind === 'soroban' ? Math.min(30, cw * 0.62) : Math.min(25, cw * 0.52), bw = Math.min(cw - 3, 52), top = (H + 1) * bh, bottom = (E + 1) * bh, bar = 10;
  const frame = t.shape === 'chalk' ? '#8A5A34' : mix(t.outline, t.lcd, 0.12), wire = mix(t.lcd, t.lcdInk, 0.45);
  const total = rods.length;
  return (
    <View testID="abacus" accessibilityLabel="Abacus">
      <View style={{ width: w, borderWidth: 8, borderColor: frame, borderRadius: t.frame === 'pixel' ? 0 : 10, backgroundColor: mix(t.lcd, t.lcdInk, 0.06), paddingHorizontal: 6, flexDirection: 'row' }}>
        {rods.map((r, i) => (
          <View key={i} style={{ width: cw, height: top + bar + bottom, alignItems: 'center', backgroundColor: i === hot ? mix(t.lcd, t.accent, 0.22) : undefined }}>
            <View style={{ position: 'absolute', top: 0, bottom: 0, width: 3, backgroundColor: wire }} />
            <View style={{ width: bw, height: top }}>{Array.from({ length: H }, (_, k) => { const on = k < r.h; return <Bead key={k} t={t} kind={kind} w={bw} h={bh} on={on} y={on ? top - (k + 1) * bh : (H - 1 - k) * bh} label={`Five bead, rod ${total - i}`} onPress={onTap && (() => onTap(i, 'h', k))} />; })}</View>
            <View style={{ height: bar, width: cw, backgroundColor: frame, alignItems: 'center', justifyContent: 'center' }}>{(total - 1 - i) % 3 === 0 && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: readable(frame) }} />}</View>
            <View style={{ width: bw, height: bottom }}>{Array.from({ length: E }, (_, k) => { const on = k < r.e; return <Bead key={k} t={t} kind={kind} w={bw} h={bh} on={on} y={(on ? k : k + 1) * bh} label={`One bead ${k + 1}, rod ${total - i}`} onPress={onTap && (() => onTap(i, 'e', k))} />; })}</View>
          </View>
        ))}
      </View>
      {numbers && <View style={{ flexDirection: 'row', paddingHorizontal: 14, marginTop: 4 }}>{rods.map((r, i) => <Text key={i} allowFontScaling={false} style={{ width: cw, textAlign: 'center', color: i === hot ? t.accent : t.lcdInk, fontFamily: t.font.bold, fontSize: 18 * t.font.scale }}>{r.h * 5 + r.e}</Text>)}</View>}
    </View>
  );
}
