import React, { ReactNode, Ref, useEffect, useImperativeHandle, useRef } from 'react';
import { Pressable, ScrollView, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useTheme } from '../theme/theme';
import { MathView } from '../math/MathView';
import { Row, fit } from '../math/cells';
import { fields, fieldNodes } from '../state/fields';
import { useStore } from '../state/store';
import { tick } from '../keypad/Key';

export function Label({ children, style, dim, bold, size = 15 }: { children: ReactNode; style?: StyleProp<TextStyle>; dim?: boolean; bold?: boolean; size?: number }) {
  const t = useTheme();
  return <Text style={[{ color: dim ? t.dim : t.ink, fontFamily: bold ? t.font.bold : t.font.regular, fontSize: size, lineHeight: size * 1.4 }, style]}>{children}</Text>;
}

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
            style={{ height: 38, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 19, backgroundColor: on ? t.ink : t.keys.fn.face }}>
            <Text style={{ color: on ? t.body : t.ink, fontFamily: t.font.medium, fontSize: 14 }}>{o.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Button({ title, onPress, quiet, style, label }: { title: string; onPress: () => void; quiet?: boolean; style?: StyleProp<ViewStyle>; label?: string }) {
  const t = useTheme();
  const c = quiet ? t.keys.fn : t.keys.go;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={4} onPress={() => { tick(); onPress(); }} style={({ pressed }) => [{ minHeight: 40, paddingHorizontal: 14, borderRadius: 11, justifyContent: 'center', alignItems: 'center', backgroundColor: c.face, borderBottomWidth: 3, borderColor: c.edge, opacity: pressed ? 0.8 : 1 }, style]}>
      <Text style={{ color: c.ink, fontFamily: t.font.medium, fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.panel, borderRadius: 14, padding: 14, gap: 10 }, style]}>{children}</View>;
}

/** Where answers appear on the tool screens: the same tinted glass as the main display. */
export function Readout({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.lcd, borderRadius: 14, padding: 14, gap: 8 }, style]}>{children}</View>;
}

export function MathLine({ row, size = 24, color }: { row: Row; size?: number; color?: string }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center' }}><MathView row={row} size={fit(row, size, Math.min(size, 17), 320)} color={color} /></ScrollView>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text accessibilityLiveRegion="polite" style={{ color: t.accent, fontFamily: t.font.medium, fontSize: 15, lineHeight: 21 }}>{children}</Text>;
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
