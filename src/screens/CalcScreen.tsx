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
import { fit, span, toText } from '../math/cells';
import { useTheme } from '../look/theme';
import { suggest } from '../tricks/suggest';
import { openTrick } from '../state/tricks';
import { Display } from '../look/Display';
import { Buddy } from '../look/Buddy';
import { Enter, Show } from '../fx/Show';
import { bus } from '../fx/bus';
import { BURSTS_MADE, dealer } from '../fx/forge';
import { dealStore, take } from '../state/deal';
import { decode, numberFrom, toCode } from '../look/recipe';
import { short } from '../look/genes';
import { cheer } from '../fx/tick';
import { chaosNow, lookStore, wearMade } from '../state/look';

export function CalcScreen() {
  const t = useTheme();
  const doc = useDoc('calc');
  const { history, error, angle, vars, show } = useStore(calcStore, (s) => s);
  const me = useStore(lookStore, (s) => (s.look === 'mine' || (s.look === 'endless' && !s.flow?.gen) ? s.me : null));
  const [size, setSize] = useState({ w: 0, h: 0 });
  const frame = useRef<React.ComponentRef<typeof View>>(null);
  const last = history[history.length - 1];
  const reveal = () => {
    if (!calcStore.get().show) return;
    calcStore.set({ show: null });
    cheer();
    frame.current?.measureInWindow((x, y, w, h) => { const at = { x: x + w * 0.68, y: y + h * 0.5 }; bus.emit('answer', at); bus.emit('burst', { kind: `#${dealer(BURSTS_MADE, dealStore.get().salt + 1)(take('burst'))}`, ...at, w: 60, label: '=', color: t.keys.go.face, seed: Math.floor(Math.random() * 1e9) }); });
  };
  // Typing again skips straight to the answer.
  useEffect(() => { if (doc.row.length && calcStore.get().show) calcStore.set({ show: null }); }, [doc.row]);
  const empty = !history.length;
  // Only the answer that was just worked out makes an entrance, not ones restored from last time.
  const fresh = useRef<number | null>(null);
  if (show) fresh.current = show.id;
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
    <Display style={{ flex: 1 }} onSize={(w, h) => setSize({ w, h })}>
    <View ref={frame} collapsable={false} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, height: 38 }}>
        <Pressable testID="angle" accessibilityRole="button" accessibilityLabel={`Angles in ${angle}. Tap to change`} hitSlop={10} onPress={() => calcStore.set({ angle: angle === 'deg' ? 'rad' : angle === 'rad' ? 'grad' : 'deg' })}>
          <Text style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 14 * t.font.scale, borderWidth: 1.5, borderColor: t.lcdLine, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3 }}>{angle === 'deg' ? 'Deg' : angle === 'rad' ? 'Rad' : 'Grad'}</Text>
        </Pressable>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, alignItems: 'center' }}>
          {saved.map(([k, v]) => <Label key={k} size={13} style={{ color: t.lcdDim }}>{`${k} = ${Number(v.toPrecision(6))}`}</Label>)}
        </ScrollView>
        {!empty && <Buddy key={t.id} kind={t.buddy} t={t} size={38} />}
        {history.length > 0 && (
          <Pressable accessibilityRole="button" hitSlop={10} accessibilityLabel="Clear history" onPress={() => calcStore.set({ history: [], show: null })}><Label size={14} style={{ color: t.lcdDim }}>Clear</Label></Pressable>
        )}
      </View>
      <ScrollView ref={list} style={{ flex: 1 }} onLayout={() => list.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 14, paddingBottom: 4 }} onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })} keyboardShouldPersistTaps="always">
        {empty && size.h > 190 && (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Buddy key={t.id} kind={t.buddy} t={t} size={Math.min(150, size.h - 175)} />
            <Text numberOfLines={1} style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 22 * t.font.scale }}>{me ? `${me.name}’s calculator` : t.name}</Text>
          </View>
        )}
        {history.map((h, i) => <Line key={h.id} entry={h} last={i === history.length - 1} fresh={fresh.current === h.id} tight={size.h < 300} />)}
      </ScrollView>
      <View style={{ paddingHorizontal: 14, paddingBottom: 8, borderTopWidth: history.length ? 1 : 0, borderColor: t.lcdLine }}>
        <MathField id="calc" kind="calc" label="Calculation" size={fit(doc.row, 30, 22)} color={t.lcdInk} hint={history.length ? undefined : 'Type a sum, or 2x + 3 = 7'} />
        <View style={{ minHeight: 26, justifyContent: 'center' }}>
          {error ? <ErrorText>{error}</ErrorText> : preview && <View testID="preview" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}><MathView row={[{ c: '=' }, ...preview]} size={19} color={t.lcdDim} /></View>}
        </View>
      </View>
      {show && last && last.id === show.id && size.w > 0 && <Show key={show.id} entry={last} kind={show.kind} seed={show.seed} value={'Ans' in vars && last.lines.length === 1 && !last.note ? vars.Ans : null} w={size.w} h={size.h} onDone={reveal} />}
    </View>
    </Display>
  );
}

function Line({ entry: h, last, fresh, tight }: { entry: Entry; last: boolean; fresh: boolean; tight: boolean }) {
  const t = useTheme();
  const showing = useStore(calcStore, (s) => !!s.show);
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const lines = h.flipped && h.alt ? h.alt : h.lines;
  // On a short display, several solutions share a line so none of them is hidden above the fold.
  const abreast = tight && lines.length > 1 && lines.every((r) => span(r) <= 14);
  const many = lines.length > 2 || abreast;
  const big = last && !many ? 38 : 24;
  const angle = useStore(calcStore, (s) => s.angle);
  const tip = useMemo(() => (last ? suggest(toText(h.row), angle)[0] : undefined), [last, h.row, angle]);
  const number = useMemo(() => { const text = toText(h.lines[0] ?? []); return last && h.lines.length === 1 && /^[-−]?[\d.,]+$/.test(text) ? numberFrom(text) : null; }, [last, h.lines]);
  const extras = [
    tip && { name: 'Do it by hand', go: () => openTrick(tip.id, tip.args) },
    h.steps.length > 0 && { name: open ? 'Hide working' : 'Show working', go: () => setOpen(!open) },
    h.digits && { name: all ? 'Shorten' : 'Show all digits', go: () => setAll(!all) },
    number !== null && { name: 'Wear it', go: () => wearMade({ code: toCode(decode(number)), name: `No. ${short(number)}`, digits: number.toString() }) },
    h.alt && { name: h.flipped ? 'Decimal' : 'Exact', go: () => flipEntry(h.id) },
  ].filter((x): x is { name: string; go: () => void } => !!x);
  return (
    <View testID={last ? 'last-entry' : undefined} style={{ paddingVertical: 8, borderTopWidth: 0, gap: 4 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Edit this again" onPress={() => { setRow('calc', h.row); focusField('calc', 'calc'); }}>
        <MathLine row={h.row} size={fit(h.row, 20, 16)} color={t.lcdDim} />
      </Pressable>
      <Pressable testID={last ? 'answer' : undefined} disabled={!h.alt} onPress={() => flipEntry(h.id)} accessibilityHint={h.alt ? 'Switches between exact and decimal' : undefined} style={abreast ? { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: 22, rowGap: 6 } : { gap: 6 }}>
        {all && h.digits
          ? <Text selectable style={{ color: t.lcdInk, fontFamily: t.font.regular, fontSize: 16, lineHeight: 23 }}>{h.digits}</Text>
          : lines.map((r, i) => <Entrance key={i} on={last && fresh && !showing} seed={h.id * 7 + i}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center' }}><Pressable disabled={!h.alt} onPress={() => flipEntry(h.id)}><MathView row={r} size={fit(r, big, 20)} color={t.lcdInk} /></Pressable></ScrollView></Entrance>)}
      </Pressable>
      {h.note ? <Label size={h.lines.length ? 14 : 20} style={{ color: t.lcdInk, textAlign: 'right' }}>{h.note}</Label> : null}
      {last && extras.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6, justifyContent: 'flex-end' }}>
          {extras.map((x) => <Pressable key={x.name} accessibilityRole="button" hitSlop={8} onPress={x.go}><Text style={{ color: t.lcdInk, fontFamily: t.font.medium, fontSize: 14 * t.font.scale, textDecorationLine: 'underline' }}>{x.name}</Text></Pressable>)}
        </View>
      )}
      {open && last && <Steps lines={h.steps} />}
    </View>
  );
}

const Entrance = ({ on, seed, children }: { on: boolean; seed: number; children: React.ReactNode }) => (on && chaosNow() !== 'calm' ? <Enter seed={seed}>{children}</Enter> : <View>{children}</View>);
