import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { MathField } from '../math/MathField';
import { MathView } from '../math/MathView';
import { Button, ErrorText, Label, MathLine, Panel, Readout, ToolHandle, ToolScroll } from '../components/ui';
import { blur, focusField, getDoc, setRow, useEnter, useFocused, useTexts } from '../state/fields';
import { toolStore } from '../state/tools';
import { useStore } from '../state/store';
import * as M from '../engine/matrix';
import { CalcError, parse } from '../engine/parse';
import { F0, Frac, evalExact, fnum, fracNode, fromDecimal } from '../engine/exact';
import { compile } from '../engine/real';
import { Row, chars, toCells, toText } from '../math/cells';
import { numberRow, rootRow } from '../math/present';
import { useTheme } from '../theme/theme';

type Name = 'A' | 'B';
type Out = { title: string; grid?: Row[][]; lines?: Row[] };

function entry(id: string): Frac {
  const s = toText(getDoc(id).row);
  if (!s) return F0;
  const n = parse(s), e = evalExact(n);
  if (e) return e;
  const x = compile(n, { angle: 'rad', vars: {}, fns: {} })({});
  if (!isFinite(x)) throw new CalcError('One of the entries has no value');
  return fromDecimal(x.toPrecision(15).replace('+', '')) ?? F0;
}
const show = (f: Frac): Row => (f.d.toString().length <= 4 ? toCells(fracNode(f)) : numberRow(fnum(f), 7));

export function MatrixScreen() {
  const { sizes } = useStore(toolStore, (s) => s);
  const ids = (['A', 'B'] as Name[]).flatMap((n) => cells(n, sizes[n]).flat());
  const watch = useTexts(ids).join('|');
  const [out, setOut] = useState<Out | null>(null);
  const [error, setError] = useState('');
  const page = useRef<ToolHandle>(null);
  useEffect(() => { setOut(null); setError(''); }, [watch, sizes]);

  const run = (title: string, f: (a: M.Matrix, b: M.Matrix) => M.Matrix | Frac | Row[]) => {
    blur();
    page.current?.showEnd();
    try {
      const get = (n: Name) => cells(n, sizes[n]).map((r) => r.map(entry));
      const r = f(get('A'), get('B'));
      setError('');
      if (!Array.isArray(r)) setOut({ title, lines: [show(r)] });
      else if (Array.isArray(r[0]) && r[0].length && 'n' in r[0][0]) setOut({ title, grid: (r as M.Matrix).map((q) => q.map(show)) });
      else setOut({ title, lines: r as Row[] });
    } catch (e) { setOut(null); setError(e instanceof CalcError ? e.message : "I couldn't work that out"); }
  };
  const list = (title: string, f: (a: M.Matrix) => M.Matrix | Frac | Row[]) => ({ title, go: () => run(title, f) });
  const both = [
    { title: 'A + B', go: () => run('A + B', M.add) }, { title: 'A − B', go: () => run('A − B', M.subtract) }, { title: 'A × B', go: () => run('A × B', M.multiply) }, { title: 'B × A', go: () => run('B × A', (a, b) => M.multiply(b, a)) },
  ];
  const single = [
    list('Determinant', M.determinant), list('Inverse', M.inverse), list('Transpose', M.transpose), list('A²', (a) => M.power(a, 2)), list('A³', (a) => M.power(a, 3)), list('Row reduce', M.rref), list('Rank', (a) => [chars(String(M.rank(a)))]), list('Trace', M.trace),
    list('Eigenvalues', (a) => M.eigenvalues(a).map((e): Row => (e.node ? [{ c: 'λ' }, { c: '=' }, ...toCells(e.node)] : rootRow('λ', { ...e, node: null })))),
  ];
  return (
    <ToolScroll handle={page} style={{ paddingHorizontal: 10 }}>
      <Grid name="A" size={sizes.A} next={cells('B', sizes.B)[0][0]} />
      <Panel><Label bold>With A alone</Label><Wrap items={single} /></Panel>
      <Grid name="B" size={sizes.B} />
      <Panel><Label bold>With both</Label><Wrap items={both} /></Panel>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {out && (
        <Readout>
          <Label bold>{out.title}</Label>
          {out.grid && <Bracketed>{out.grid.map((r, i) => <View key={i} style={{ flexDirection: 'row', gap: 6 }}>{r.map((x, j) => <View key={j} style={{ flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}><MathView row={x} size={20} /></View>)}</View>)}</Bracketed>}
          {out.lines?.map((r, i) => <MathLine key={i} row={r} size={27} />)}
          {out.grid && <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{(['A', 'B'] as Name[]).map((n) => <Button key={n} quiet title={`Copy into ${n}`} onPress={() => { const g = out.grid!; toolStore.set((s) => ({ sizes: { ...s.sizes, [n]: [g.length, g[0].length] } })); cells(n, [g.length, g[0].length]).forEach((r, i) => r.forEach((id, j) => setRow(id, g[i][j]))); }} />)}</View>}
        </Readout>
      )}
    </ToolScroll>
  );
}
const cells = (n: Name, [r, c]: [number, number]) => Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => `m${n}${i}${j}`));

const Wrap = ({ items }: { items: { title: string; go: () => void }[] }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{items.map((x) => <Button key={x.title} quiet title={x.title} onPress={x.go} />)}</View>;

function Bracketed({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const side = { width: 7, borderTopWidth: 2, borderBottomWidth: 2, borderColor: t.ink };
  return <View style={{ flexDirection: 'row', gap: 6 }}><View style={[side, { borderLeftWidth: 2 }]} /><View style={{ flex: 1, gap: 6, paddingVertical: 4 }}>{children}</View><View style={[side, { borderRightWidth: 2 }]} /></View>;
}

function Grid({ name, size, next }: { name: Name; size: [number, number]; next?: string }) {
  const grid = cells(name, size), flat = grid.flat();
  const set = (i: 0 | 1, d: number) => toolStore.set((s) => { const z = [...s.sizes[name]] as [number, number]; z[i] = Math.max(1, Math.min(5, z[i] + d)); return { sizes: { ...s.sizes, [name]: z } }; });
  return (
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Label bold size={18}>{name}</Label>
        <View style={{ flexDirection: 'row', gap: 14 }}><Stepper name="Rows" n={size[0]} set={(d) => set(0, d)} /><Stepper name="Columns" n={size[1]} set={(d) => set(1, d)} /></View>
      </View>
      <Bracketed>{grid.map((r, i) => <View key={i} style={{ flexDirection: 'row', gap: 6 }}>{r.map((id) => <CellInput key={id} id={id} next={flat[flat.indexOf(id) + 1] ?? next} />)}</View>)}</Bracketed>
    </Panel>
  );
}
function Stepper({ name, n, set }: { name: string; n: number; set: (d: number) => void }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Label dim size={14}>{`${name} ${n}`}</Label><Button quiet title="−" label={`Fewer ${name}`} onPress={() => set(-1)} style={{ minHeight: 34, paddingHorizontal: 11 }} /><Button quiet title="+" label={`More ${name}`} onPress={() => set(1)} style={{ minHeight: 34, paddingHorizontal: 10 }} /></View>;
}
function CellInput({ id, next }: { id: string; next?: string }) {
  const t = useTheme();
  const on = useFocused(id);
  useEnter(id, () => (next ? focusField(next, 'number') : blur()));
  return <View style={{ flex: 1, borderRadius: 8, backgroundColor: on ? t.lcd : t.body, paddingHorizontal: 4 }}><MathField id={id} kind="number" label={`Entry ${id.slice(1)}`} size={19} align="center" hint="0" style={{ minHeight: 42 }} /></View>;
}
