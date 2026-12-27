import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View as Box } from 'react-native';
import { GraphCanvas } from './GraphCanvas';
import { MathField } from '../math/MathField';
import { Button, Choices, ErrorText, Label } from '../components/ui';
import { Slider } from '../components/Slider';
import { EXAMPLES, addCurve, graphStore, homeView, loadExample, removeCurve } from '../state/graph';
import { blur, fields, focusField, useEnter, useTexts } from '../state/fields';
import { useStore } from '../state/store';
import { Item, readItems } from '../engine/graph';
import { formatNumber } from '../engine/format';
import { contrast, mix, readable } from '../look/color';
import { InkContext, useTheme } from '../look/theme';
import { Icon, IconName } from '../look/sprites';

export function GraphScreen() {
  const t = useTheme();
  const { curves, sliders, view } = useStore(graphStore, (s) => s);
  const focus = useStore(fields, (s) => s.focus);
  const texts = useTexts(curves.map((c) => c.id));
  const values = useMemo(() => Object.fromEntries(Object.entries(sliders).map(([k, s]) => [k, s.v])), [sliders]);
  const joined = texts.join('\n');
  const { items, missing, used } = useMemo(() => readItems(joined.split('\n'), values), [joined, values]);
  const shown = useMemo(() => curves.map((c) => ({ id: c.id, hidden: c.hidden, color: t.plots[c.color] })), [curves, t]);
  const [playing, setPlaying] = useState<string | null>(null);
  const [table, setTable] = useState<string | null>(null);
  const [examples, setExamples] = useState(false);
  const play = [t.keys.go.face, t.keys.num.face, t.keys.op.face, t.keys.wipe.face].find((c) => contrast(c, t.panel) > 2.4) ?? t.ink;
  const active = curves.findIndex((c) => c.id === focus);

  // Sweep a slider back and forth until it is stopped.
  useEffect(() => {
    if (!playing || !graphStore.get().sliders[playing]) return;
    let raf = 0, last = 0, dir = 1;
    const step = (now: number) => {
      const s = graphStore.get().sliders[playing];
      if (!s) return;
      if (now - last > 30) {
        const dt = last ? Math.min(80, now - last) : 30;
        last = now;
        let v = s.v + (dir * (s.max - s.min) * dt) / 6000;
        if (v >= s.max) { v = s.max; dir = -1; } else if (v <= s.min) { v = s.min; dir = 1; }
        graphStore.set((g) => ({ sliders: { ...g.sliders, [playing]: { ...s, v } } }));
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const setSlider = (k: string, v: number) => graphStore.set((s) => ({ sliders: { ...s.sliders, [k]: { ...s.sliders[k], v } } }));
  const addSliders = () => graphStore.set((s) => ({ sliders: { ...s.sliders, ...Object.fromEntries(missing.map((k) => [k, { v: 1, min: -10, max: 10 }])) } }));
  const zoom = (k: number) => graphStore.set((s) => ({ view: { ...s.view, scale: Math.max(1e-4, Math.min(1e7, s.view.scale * k)) } }));

  return (
    <Box style={{ flex: 1 }}>
      <Box style={{ flex: 1, minHeight: 150 }}>
        <GraphCanvas items={items} curves={shown} active={active} view={view} busy={!!playing} onView={(v) => graphStore.set({ view: v })} onTap={blur} />
        <Box style={{ position: 'absolute', right: 10, top: 10, gap: 6 }}>
          <Round s="+" say="Zoom in" go={() => zoom(1.5)} /><Round s="−" say="Zoom out" go={() => zoom(1 / 1.5)} />
          {(view.cx !== homeView.cx || view.cy !== homeView.cy || view.scale !== homeView.scale) && <Round icon="home" say="Back to the start" go={() => graphStore.set({ view: homeView })} />}
        </Box>
      </Box>
      <InkContext.Provider value={{ ink: t.ink, dim: t.dim }}>
      <Box style={{ maxHeight: focus ? 190 : 290, borderTopWidth: 1, borderColor: t.line, backgroundColor: t.panel }}>
        <Box style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 12, paddingRight: 10, paddingVertical: 6, gap: 8 }}>
          <Button quiet title="Add line" onPress={() => addCurve()} />
          {missing.length > 0 && <Button title={`Add slider${missing.length > 1 ? 's' : ''} for ${missing.join(', ')}`} onPress={addSliders} style={{ flexShrink: 1 }} />}
          <Button quiet title="Examples" onPress={() => setExamples(!examples)} />
        </Box>
        {examples && <Box style={{ paddingBottom: 8 }}><Choices label="Example graphs" options={EXAMPLES.map((e) => ({ id: e.name, name: e.name }))} value="" onChange={(n) => { setPlaying(null); setTable(null); blur(); loadExample(EXAMPLES.find((e) => e.name === n)!); setExamples(false); }} /></Box>}
        <ScrollView keyboardShouldPersistTaps="always">
          {used.map((k) => (
            <Box key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderTopWidth: 1, borderColor: t.grid }}>
              <Pressable testID={`play-${k}`} accessibilityRole="button" accessibilityLabel={playing === k ? `Stop ${k}` : `Animate ${k}`} hitSlop={8} onPress={() => setPlaying(playing === k ? null : k)} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: play, alignItems: 'center', justifyContent: 'center' }}>
                {playing === k ? <Box style={{ width: 10, height: 10, backgroundColor: readable(play) }} /> : <Box style={{ marginLeft: 3, borderTopWidth: 6, borderBottomWidth: 6, borderLeftWidth: 10, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: readable(play) }} />}
              </Pressable>
              <Label style={{ width: 78 }}><Text style={{ fontFamily: t.font.math, fontSize: 19 }}>{k}</Text>{` = ${formatNumber(Number(sliders[k].v.toFixed(2)))}`}</Label>
              <Slider label={`Value of ${k}`} value={sliders[k].v} min={sliders[k].min} max={sliders[k].max} color={play} onChange={(v) => { setPlaying(null); setSlider(k, v); }} />
            </Box>
          ))}
          {curves.map((c, i) => <CurveRow key={c.id} id={c.id} color={shown[i].color} hidden={!!c.hidden} item={items[i]} table={table === c.id} onTable={() => setTable(table === c.id ? null : c.id)} />)}
        </ScrollView>
      </Box>
      </InkContext.Provider>
    </Box>
  );
}

function Round({ s, icon, say, go }: { s?: string; icon?: IconName; say: string; go: () => void }) {
  const t = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={say} hitSlop={4} onPress={go} style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: t.keys.fn.face, borderBottomWidth: 3, borderColor: t.keys.fn.edge, alignItems: 'center', justifyContent: 'center' }}>{icon ? <Icon name={icon} size={20} color={t.keys.fn.ink} /> : <Text style={{ color: t.keys.fn.ink, fontFamily: 'Rubik_500Medium', fontSize: 19, lineHeight: 24 }}>{s}</Text>}</Pressable>;
}

function CurveRow({ id, color, hidden, item, table, onTable }: { id: string; color: string; hidden: boolean; item?: Item; table: boolean; onTable: () => void }) {
  const t = useTheme();
  const focused = useStore(fields, (s) => s.focus === id);
  const seen = useRef(false);
  useEffect(() => { if (focused) seen.current = true; }, [focused]);
  useEnter(id, () => {
    const { curves } = graphStore.get();
    const i = curves.findIndex((c) => c.id === id);
    if (i < curves.length - 1) focusField(curves[i + 1].id, 'graph'); else addCurve();
  });
  const p = item?.plot;
  return (
    <Box style={{ borderTopWidth: 1, borderColor: t.grid, backgroundColor: focused ? mix(t.panel, t.ink, 0.07) : t.panel }}>
      <Box style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 6, gap: 10 }}>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: !hidden }} accessibilityLabel={hidden ? 'Show this curve' : 'Hide this curve'} hitSlop={10} onPress={() => graphStore.set((s) => ({ curves: s.curves.map((c) => (c.id === id ? { ...c, hidden: !c.hidden } : c)) }))}
          style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: color, backgroundColor: hidden ? 'transparent' : color }} />
        <MathField id={id} kind="graph" label="Graph line" size={21} hint="Type a function, like x² or sin x" style={{ flex: 1, minHeight: 46 }} />
        {p?.kind === 'value' && <Label dim>{`= ${formatNumber(p.v, 8)}`}</Label>}
        {p?.kind === 'y' && p.op === '=' && <Pressable accessibilityRole="button" accessibilityState={{ expanded: table }} hitSlop={8} onPress={onTable}><Text style={{ color: t.ink, fontFamily: t.font.medium, fontSize: 14, textDecorationLine: 'underline' }}>{table ? 'Hide table' : 'Table'}</Text></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Remove this line" hitSlop={6} onPress={() => removeCurve(id)} style={{ width: 34, height: 40, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.dim, fontSize: 20, fontFamily: t.font.regular }}>×</Text></Pressable>
      </Box>
      {item?.error && !focused ? <Box style={{ paddingHorizontal: 46, paddingBottom: 8 }}><ErrorText>{item.error}</ErrorText></Box> : null}
      {table && p?.kind === 'y' && <Table f={(x) => p.f({ x })} />}
    </Box>
  );
}

function Table({ f }: { f: (x: number) => number }) {
  const t = useTheme();
  const [step, setStep] = useState(1);
  const xs = Array.from({ length: 13 }, (_, i) => Number(((i - 6) * step).toFixed(6)));
  const cell = { minWidth: 62, paddingVertical: 6, textAlign: 'center' as const };
  return (
    <Box style={{ paddingLeft: 46, paddingBottom: 10, gap: 6 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Box style={{ marginRight: 8 }}><Label dim style={{ ...cell, minWidth: 24 }}>x</Label><Label dim style={{ ...cell, minWidth: 24 }}>y</Label></Box>
        {xs.map((x) => <Box key={x} style={{ borderLeftWidth: 1, borderColor: t.line }}><Label dim style={cell}>{formatNumber(x)}</Label><Label style={cell}>{formatNumber(f(x), 6)}</Label></Box>)}
      </ScrollView>
      <Box style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Label dim size={14}>{`Steps of ${step}`}</Label><Button quiet title="Finer" onPress={() => setStep(Math.max(0.0625, step / 2))} /><Button quiet title="Wider" onPress={() => setStep(Math.min(64, step * 2))} /></Box>
    </Box>
  );
}
