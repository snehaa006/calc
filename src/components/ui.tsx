import React, { ReactNode, Ref, useEffect, useImperativeHandle, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import { readable } from '../look/color';
import { InkContext, Theme, useInk, useTheme } from '../look/theme';
import { MathView } from '../math/MathView';
import { Row, fit } from '../math/cells';
import { fields, fieldNodes } from '../state/fields';
import { useStore } from '../state/store';
import { tick } from '../fx/tick';
import { MOVES, anyMove, play as perform, useChannels } from '../fx/moves';
import { chaosNow } from '../state/look';
import { Icon } from '../look/sprites';

export function Label({ children, style, dim, bold, size = 15 }: { children: ReactNode; style?: StyleProp<TextStyle>; dim?: boolean; bold?: boolean; size?: number }) {
  const t = useTheme(), c = useInk();
  return <Text style={[{ color: dim ? c.dim : c.ink, fontFamily: bold ? t.font.bold : t.font.regular, fontSize: size * t.font.scale, lineHeight: size * 1.4 * Math.max(1, t.font.scale) }, style]}>{children}</Text>;
}

const corner = (t: Theme) => (t.frame === 'pixel' ? 0 : t.frame === 'comic' || t.frame === 'board' ? 4 : 14);
const edge = (t: Theme) => (t.frame === 'comic' || t.frame === 'sketch' || t.frame === 'pixel' ? 2.5 : 0);

export type Option<T extends string> = { id: T; name: string };
/** A row of choices; it scrolls sideways when it runs out of room. */
export function Choices<T extends string>({ options, value, onChange, label }: { options: Option<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 14 }} accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ checked: on }} hitSlop={4} onPress={() => { tick(); onChange(o.id); }}
            style={{ height: 38, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 19, borderWidth: t.shape === 'chalk' ? 1.5 : 0, borderColor: on ? t.keys.on.face : t.keys.fn.ink, backgroundColor: on ? t.keys.on.face : t.keys.fn.face }}>
            <Text style={{ color: on ? t.keys.on.ink : t.keys.fn.ink, fontFamily: t.font.medium, fontSize: 14 * t.font.scale }}>{o.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Button({ title, onPress, quiet, compact, style, label }: { title: string; onPress: () => void; quiet?: boolean; compact?: boolean; style?: StyleProp<ViewStyle>; label?: string }) {
  const t = useTheme();
  const c = quiet ? t.keys.fn : t.keys.go, line = t.shape === 'chalk';
  const ch = useChannels();
  const play = () => { ch.reset(); (chaosNow() === 'calm' ? MOVES.press(ch, Math.random) : perform(ch, anyMove(Math.random))).start(); };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} hitSlop={4} onPress={() => { tick(); play(); onPress(); }} style={style}>
      {({ pressed }) => (
        <Animated.View pointerEvents="none" style={[ch.style, { minHeight: compact ? 34 : 40, paddingHorizontal: compact ? 10 : 14, borderRadius: t.shape === 'pixel' || t.shape === 'comic' ? 3 : t.shape === 'pill' || t.shape === 'bubble' ? 20 : 11, justifyContent: 'center', alignItems: 'center', backgroundColor: pressed ? c.edge : c.face, borderWidth: line ? 1.5 : 0, borderBottomWidth: line ? 1.5 : 3, borderColor: line ? c.ink : c.edge }]}>
          <Text style={{ color: c.ink, fontFamily: t.font.medium, fontSize: 15 * t.font.scale }}>{title}</Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <InkContext.Provider value={{ ink: t.ink, dim: t.dim }}><View style={[{ backgroundColor: t.panel, borderRadius: corner(t), borderWidth: edge(t), borderColor: t.outline, padding: 14, gap: 10 }, style]}>{children}</View></InkContext.Provider>;
}

/** The top of a page you can go back from. */
export function PageTitle({ title, about, back, onBack }: { title: string; about?: string; back: string; onBack: () => void }) {
  const t = useTheme(), { dim } = useInk();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable testID="back" accessibilityRole="button" accessibilityLabel={back} hitSlop={8} onPress={onBack} style={{ width: 42, height: 42, borderRadius: t.shape === 'pixel' || t.shape === 'comic' ? 4 : 21, backgroundColor: t.keys.fn.face, alignItems: 'center', justifyContent: 'center' }}><Icon name="left" size={18} color={t.keys.fn.ink} /></Pressable>
      <View style={{ flex: 1 }}><Text accessibilityRole="header" style={{ color: t.bodyInk, fontFamily: t.font.bold, fontSize: 24 * t.font.scale }}>{title}</Text>{about ? <Text style={{ color: dim, fontFamily: t.font.regular, fontSize: 14 * t.font.scale }}>{about}</Text> : null}</View>
    </View>
  );
}
export const Heading = ({ children }: { children: string }) => { const t = useTheme(); return <Text accessibilityRole="header" style={{ color: t.bodyInk, fontFamily: t.font.bold, fontSize: 18 * t.font.scale, marginTop: 6 }}>{children}</Text>; };

/** Where answers appear on the tool screens: the same tinted glass as the main display. */
export function Readout({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <InkContext.Provider value={{ ink: t.lcdInk, dim: t.lcdDim }}><View style={[{ backgroundColor: t.lcd, borderRadius: corner(t), borderWidth: edge(t), borderColor: t.outline, padding: 14, gap: 8 }, style]}>{children}</View></InkContext.Provider>;
}

export function MathLine({ row, size = 24, color }: { row: Row; size?: number; color?: string }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center' }}><MathView row={row} size={fit(row, size, Math.min(size, 17), 320)} color={color} /></ScrollView>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  const t = useTheme();
  const c = t.keys.wipe, face = t.shape === 'chalk' ? c.ink : c.face;
  return <Text accessibilityLiveRegion="polite" style={{ alignSelf: 'flex-start', color: readable(face), backgroundColor: face, fontFamily: t.font.medium, fontSize: 14 * t.font.scale, lineHeight: 20 * Math.max(1, t.font.scale), paddingHorizontal: 9, paddingVertical: 3, borderRadius: 7, overflow: 'hidden' }}>{children}</Text>;
}

export function Steps({ lines, title = 'Working' }: { lines: { text?: string; row?: Row }[]; title?: string }) {
  const t = useTheme();
  if (!lines.length) return null;
  return (
    <View style={{ gap: 8, borderTopWidth: 1, borderColor: t.lcdLine, paddingTop: 10 }}>
      <Label bold size={14}>{title}</Label>
      {lines.map((l, i) => <View key={i} style={{ gap: 3 }}>{l.text ? <Label dim size={14}>{l.text}</Label> : null}{l.row ? <MathLine row={l.row} size={19} /> : null}</View>)}
    </View>
  );
}

export type ToolHandle = { showEnd: () => void };
/** Page scroller for the tool tabs. It keeps the field being typed in clear of the keypad. */
export function ToolScroll({ children, style, handle }: { children: ReactNode; style?: StyleProp<ViewStyle>; handle?: Ref<ToolHandle> }) {
  const focus = useStore(fields, (s) => s.focus);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const frame = useRef<React.ComponentRef<typeof View>>(null);
  const y = useRef(0);
  useImperativeHandle(handle, () => ({ showEnd: () => { setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80); } }));
  useEffect(() => {
    if (!focus) return;
    const wait = setTimeout(() => fieldNodes[focus]?.measureInWindow((_x, top, _w, h) => frame.current?.measureInWindow((_fx, from, _fw, room) => {
      const below = top + h + 14 - (from + room), above = top - 14 - from;
      if (below > 0) scroll.current?.scrollTo({ y: y.current + below, animated: true });
      else if (above < 0) scroll.current?.scrollTo({ y: Math.max(0, y.current + above), animated: true });
    })), 90);
    return () => clearTimeout(wait);
  }, [focus]);
  return (
    <View ref={frame} style={{ flex: 1 }} collapsable={false}>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={[{ gap: 12, paddingBottom: 24 }, style]} keyboardShouldPersistTaps="always" scrollEventThrottle={32} onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; }}>{children}</ScrollView>
    </View>
  );
}
