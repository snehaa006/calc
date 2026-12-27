import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { MathField } from '../math/MathField';
import { MathView } from '../math/MathView';
import { ErrorText, Label, MathLine, Steps } from '../components/ui';
import { calcStore, enter, flipEntry, memoryNow, Entry } from '../state/calc';
import { focusField, setRow, useDoc, useEnter } from '../state/fields';
import { useStore } from '../state/store';
import { evaluate } from '../engine/calc';
import { present } from '../math/present';
import { fit, toText } from '../math/cells';
import { useTheme } from '../theme/theme';

export function CalcScreen() {
  const t = useTheme();
  const { history, error, angle, vars } = useStore(calcStore, (s) => s);
  const doc = useDoc('calc');
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEnter('calc', enter);
  useEffect(() => { calcStore.set({ error: null }); }, [doc.row]);

  // Show the answer as it forms, but only for plain sums; solving waits for =.
  const preview = useMemo(() => {
    const text = toText(doc.row);
    if (!text || /[=<>≤≥∫ΣΠδ∞]|rand/.test(text) || /^-?[\d.]+$/.test(text)) return null;
    try { const s = present(evaluate(text, memoryNow()).value); return s.lines[0] ?? null; } catch { return null; }
  }, [doc.row, angle, vars]);

  const saved = Object.entries(vars).filter(([k]) => k !== 'Ans');
  return (
    <View style={{ flex: 1, marginHorizontal: 8, borderRadius: 16, backgroundColor: t.lcd, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, height: 38 }}>
        <Pressable testID="angle" accessibilityRole="button" accessibilityLabel={`Angles in ${angle}. Tap to change`} hitSlop={10} onPress={() => calcStore.set({ angle: angle === 'deg' ? 'rad' : angle === 'rad' ? 'grad' : 'deg' })}>
          <Text style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 14, borderWidth: 1.5, borderColor: t.lcdLine, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3 }}>{angle === 'deg' ? 'Deg' : angle === 'rad' ? 'Rad' : 'Grad'}</Text>
        </Pressable>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, alignItems: 'center' }}>
          {saved.map(([k, v]) => <Label key={k} size={13} style={{ color: t.lcdDim }}>{`${k} = ${Number(v.toPrecision(6))}`}</Label>)}
        </ScrollView>
        {history.length > 0 && (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => calcStore.set({ history: [] })}><Label size={14} style={{ color: t.lcdDim }}>Clear history</Label></Pressable>
        )}
      </View>
      <ScrollView ref={list} style={{ flex: 1 }} onLayout={() => list.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 14, paddingBottom: 4 }} onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })} keyboardShouldPersistTaps="always">
        {history.map((h, i) => <Line key={h.id} entry={h} last={i === history.length - 1} />)}
      </ScrollView>
      <View style={{ paddingHorizontal: 14, paddingBottom: 8, borderTopWidth: history.length ? 1 : 0, borderColor: t.lcdLine }}>
        <MathField id="calc" kind="calc" label="Calculation" size={fit(doc.row, 30, 22)} color={t.lcdInk} hint={history.length ? undefined : 'Type a sum, or an equation like 2x + 3 = 7'} />
        <View style={{ minHeight: 26, justifyContent: 'center' }}>
          {error ? <ErrorText>{error}</ErrorText> : preview && <View testID="preview" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}><MathView row={[{ c: '=' }, ...preview]} size={19} color={t.lcdDim} /></View>}
        </View>
      </View>
    </View>
  );
}

function Line({ entry: h, last }: { entry: Entry; last: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const lines = h.flipped && h.alt ? h.alt : h.lines;
  const many = lines.length > 2;
  const big = last && !many ? 38 : 24;
  const extras = [
    h.steps.length > 0 && { name: open ? 'Hide working' : 'Show working', go: () => setOpen(!open) },
    h.digits && { name: all ? 'Shorten' : 'Show all digits', go: () => setAll(!all) },
    h.alt && { name: h.flipped ? 'Decimal' : 'Exact', go: () => flipEntry(h.id) },
  ].filter((x): x is { name: string; go: () => void } => !!x);
  return (
    <View testID={last ? 'last-entry' : undefined} style={{ paddingVertical: 8, borderTopWidth: 0, gap: 4 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Edit this again" onPress={() => { setRow('calc', h.row); focusField('calc', 'calc'); }}>
        <MathLine row={h.row} size={fit(h.row, 20, 16)} color={t.lcdDim} />
      </Pressable>
      <Pressable testID={last ? 'answer' : undefined} disabled={!h.alt} onPress={() => flipEntry(h.id)} accessibilityHint={h.alt ? 'Switches between exact and decimal' : undefined} style={{ gap: 6 }}>
        {all && h.digits
          ? <Text selectable style={{ color: t.lcdInk, fontFamily: t.font.regular, fontSize: 16, lineHeight: 23 }}>{h.digits}</Text>
          : lines.map((r, i) => <ScrollView key={i} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center' }}><Pressable disabled={!h.alt} onPress={() => flipEntry(h.id)}><MathView row={r} size={fit(r, big, 20)} color={t.lcdInk} /></Pressable></ScrollView>)}
      </Pressable>
      {h.note ? <Label size={h.lines.length ? 14 : 20} style={{ color: t.lcdInk, textAlign: 'right' }}>{h.note}</Label> : null}
      {last && extras.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 18, justifyContent: 'flex-end' }}>
          {extras.map((x) => <Pressable key={x.name} accessibilityRole="button" hitSlop={8} onPress={x.go}><Text style={{ color: t.lcdInk, fontFamily: t.font.medium, fontSize: 14, textDecorationLine: 'underline' }}>{x.name}</Text></Pressable>)}
        </View>
      )}
      {open && last && <Steps lines={h.steps} />}
    </View>
  );
}
