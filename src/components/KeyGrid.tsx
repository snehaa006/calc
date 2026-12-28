/** Subjects laid out like a calculator's own keypad: one big key each, with its name underneath. */
import React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { Cap, Label as KeyLabel } from '../keypad/Key';
import { Glyph, isGlyph } from '../look/glyphs';
import { useInk, useTheme } from '../look/theme';
import { MOVES, anyMove, play, useChannels } from '../fx/moves';
import { chaosNow } from '../state/look';
import { tick } from '../fx/tick';

/** `sign` is a drawing's name, or up to three characters to print on the key. */
export type Subject = { id: string; name: string; sign: string; look?: 'num' | 'op' | 'fn' | 'go' | 'wipe'; label?: string };
export function KeyGrid({ items, width, onPick, columns = 4 }: { items: Subject[]; width: number; onPick: (id: string) => void; columns?: number }) {
  const gap = 10, col = (width - gap * (columns - 1)) / columns, rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, i) => items.slice(i * columns, i * columns + columns));
  return <View style={{ gap: 14 }}>{rows.map((r, i) => <View key={i} style={{ flexDirection: 'row', gap }}>{r.map((x) => <SubjectKey key={x.id} x={x} w={col} onPress={() => onPick(x.id)} />)}</View>)}</View>;
}

function SubjectKey({ x, w, onPress }: { x: Subject; w: number; onPress: () => void }) {
  const t = useTheme(), { ink } = useInk(), ch = useChannels(), c = t.keys[x.look ?? 'num'], h = Math.min(66, w * 0.8);
  const longest = Math.max(...x.name.split(' ').map((s) => s.length)), scale = Math.min(1.12, t.font.scale), size = Math.min(14, (w + 2) / (longest * (t.font.digit / t.font.scale) * scale));
  const go = () => { tick(); ch.reset(); (chaosNow() === 'calm' ? MOVES.press(ch, Math.random) : play(ch, anyMove(Math.random))).start(); onPress(); };
  return (
    <Pressable testID={`subject-${x.id}`} accessibilityRole="button" accessibilityLabel={x.label ?? x.name} onPress={go} style={{ width: w, gap: 6 }}>
      {({ pressed }) => <>
        <Animated.View pointerEvents="none" style={ch.style}><Cap t={t} c={c} h={h} pressed={pressed} id={x.id} big>{isGlyph(x.sign) ? <View><Glyph name={x.sign} size={h * 0.5} color={c.ink} /></View> : <KeyLabel face={x.sign} s={x.sign.length > 2 ? h * 0.42 : h * 0.5} color={c.ink} t={t} small={false} />}</Cap></Animated.View>
        <Text allowFontScaling={false} numberOfLines={2} style={{ color: ink, fontFamily: t.font.medium, fontSize: size * scale, lineHeight: size * 1.25 * Math.max(1, t.font.scale), textAlign: 'center' }}>{x.name}</Text>
      </>}
    </Pressable>
  );
}
