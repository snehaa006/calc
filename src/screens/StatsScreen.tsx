import React from 'react';
import { ScrollView, View } from 'react-native';
import { Choices, ErrorText, Label, Panel, Readout, ToolScroll } from '../components/ui';
import { Bell, Scatter, Spread } from '../components/charts';
import { MathField } from '../math/MathField';
import { MathView } from '../math/MathView';
import { StatsMode, toolStore } from '../state/tools';
import { useStore } from '../state/store';
import { blur, focusField, setRow, useEnter, useTexts } from '../state/fields';
import { readList, useNumbers } from '../state/numbers';
import { Fit, Model, binomialCdf, binomialPmf, normalCdf, normalInverse, poissonCdf, poissonPmf, regress, summarize } from '../engine/stats';
import { formatNumber } from '../engine/format';
import { CalcError } from '../engine/parse';
import { Button } from '../components/ui';
import { Row, chars } from '../math/cells';
import { numberRow } from '../math/present';
import { useTheme } from '../look/theme';
import { mix } from '../look/color';

export function StatsScreen() {
  const mode = useStore(toolStore, (s) => s.stats);
  return (
    <ToolScroll>
      <Choices<StatsMode> label="Kind of statistics" value={mode} onChange={(stats) => { toolStore.set({ stats }); blur(); }} options={[{ id: 'list', name: 'One list' }, { id: 'pairs', name: 'Pairs and fits' }, { id: 'chance', name: 'Probability' }]} />
      <View style={{ paddingHorizontal: 10, gap: 12 }}>{mode === 'list' ? <OneList /> : mode === 'pairs' ? <Pairs /> : <Chance />}</View>
    </ToolScroll>
  );
}

const f = (x: number) => (Number.isNaN(x) ? 'needs more values' : formatNumber(x, 9));
export function Facts({ rows }: { rows: [string, string][] }) {
  const t = useTheme();
  return <View>{rows.map(([k, v], i) => <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: t.lcdLine }}><Label style={{ color: t.lcdDim }}>{k}</Label><Label bold style={{ flexShrink: 1, textAlign: 'right' }}>{v}</Label></View>)}</View>;
}
const Sample = ({ go }: { go: () => void }) => <Button quiet title="Use sample data" onPress={go} style={{ alignSelf: 'flex-start' }} />;

function OneList() {
  const [text] = useTexts(['list']);
  useEnter('list', blur);
  const xs = readList(text);
  const s = xs?.length ? summarize(xs) : null;
  return (
    <>
      <Panel><Label dim size={14}>Values, with commas between them</Label><MathField id="list" kind="number" label="List of values" size={23} hint="12, 15, 11, 18" />{!text && <Sample go={() => setRow('list', chars('12,15,11,18,15,21,9,14,16,15,13,27'))} />}</Panel>
      {text && !xs ? <ErrorText>One of these isn't a finished number yet</ErrorText> : null}
      {s && (
        <>
          <Panel><Spread data={xs!} s={s} /></Panel>
          <Readout><Facts rows={[['Count', String(s.n)], ['Mean', f(s.mean)], ['Median', f(s.median)], ['Mode', s.mode.length ? s.mode.map(f).join(', ') : 'none'], ['Sum', f(s.sum)], ['Smallest to largest', `${f(s.min)} to ${f(s.max)}`], ['Range', f(s.range)], ['Quartiles', `${f(s.q1)} and ${f(s.q3)}`], ['Interquartile range', f(s.iqr)], ['Standard deviation (sample)', f(s.sdSample)], ['Standard deviation (population)', f(s.sdPop)], ['Variance (sample)', f(s.varSample)], ['Variance (population)', f(s.varPop)], ['Sum of squares', f(s.sumSq)]]} /></Readout>
        </>
      )}
    </>
  );
}

const MODELS: { id: Model; name: string }[] = [{ id: 'linear', name: 'Straight line' }, { id: 'quadratic', name: 'Quadratic' }, { id: 'exponential', name: 'Exponential' }, { id: 'power', name: 'Power' }, { id: 'log', name: 'Logarithmic' }];

function equation(fit: Fit): Row {
  const n = (x: number, first = false): Row => { const r = numberRow(Number(Math.abs(x).toPrecision(5))); return first ? (x < 0 ? [{ c: '−' }, ...r] : r) : [{ c: x < 0 ? '−' : '+' }, ...r]; };
  const [a, b, c] = fit.coef, x: Row = [{ c: 'x' }], y: Row = [{ c: 'y' }, { c: '=' }];
  switch (fit.model) {
    case 'linear': return [...y, ...n(b, true), ...x, ...n(a)];
    case 'quadratic': return [...y, ...n(c, true), ...x, { f: 'sup', s: [chars('2')] }, ...n(b), ...x, ...n(a)];
    case 'exponential': return [...y, ...n(a, true), { c: '×' }, ...n(b, true), { f: 'sup', s: [x] }];
    case 'power': return [...y, ...n(a, true), ...x, { f: 'sup', s: [n(b, true)] }];
    case 'log': return [...y, ...n(a, true), ...n(b), { c: 'ln' }, { c: '(' }, ...x, { c: ')' }];
  }
}

function Pairs() {
  const model = useStore(toolStore, (s) => s.model);
  const [tx, ty] = useTexts(['px', 'py']);
  useEnter('px', () => focusField('py', 'number'));
  useEnter('py', blur);
  const xs = readList(tx), ys = readList(ty);
  const ready = xs && ys && xs.length === ys.length && xs.length > 1;
  let fit: Fit | null = null, error = '';
  if (ready) { try { fit = regress(xs, ys, model); } catch (e) { error = e instanceof CalcError ? e.message : 'No fit found'; } }
  else if (tx && ty) error = !xs || !ys ? "One of these isn't a finished number yet" : xs.length !== ys.length ? `x has ${xs.length} values and y has ${ys.length}. They need to match` : 'Add at least two pairs';
  return (
    <>
      <Panel>
        <Label dim size={14}>x values</Label><MathField id="px" kind="number" label="x values" size={22} hint="1, 2, 3, 4" />
        <Label dim size={14}>y values</Label><MathField id="py" kind="number" label="y values" size={22} hint="2.1, 3.9, 6.2, 7.8" />
        {!tx && !ty && <Sample go={() => { setRow('px', chars('1,2,3,4,5,6,7')); setRow('py', chars('2.1,3.9,6.2,7.8,10.1,12.2,13.7')); }} />}
      </Panel>
      <View style={{ marginHorizontal: -10 }}><Choices label="Kind of fit" options={MODELS} value={model} onChange={(m) => toolStore.set({ model: m })} /></View>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {ready && <Panel><Scatter xs={xs} ys={ys} fit={fit?.at} /></Panel>}
      {fit && <Readout><ScrollView horizontal showsHorizontalScrollIndicator={false}><MathView row={equation(fit)} size={24} /></ScrollView><Facts rows={[...(fit.r !== undefined ? [['Correlation r', f(Number(fit.r.toFixed(8)))] as [string, string]] : []), ['Fit quality R²', f(Number(fit.r2.toFixed(8)))]]} /></Readout>}
    </>
  );
}

function Chance() {
  const kind = useStore(toolStore, (s) => s.chance);
  return (
    <>
      <View style={{ marginHorizontal: -10 }}><Choices label="Distribution" value={kind} onChange={(chance) => toolStore.set({ chance })} options={[{ id: 'normal', name: 'Normal' }, { id: 'binomial', name: 'Binomial' }, { id: 'poisson', name: 'Poisson' }]} /></View>
      {kind === 'normal' ? <Normal /> : kind === 'binomial' ? <Binomial /> : <Poisson />}
    </>
  );
}
export function NumberBox({ id, name, hint, next, min = 110 }: { id: string; name: string; hint: string; next?: string; min?: number }) {
  useEnter(id, () => (next ? focusField(next, 'number') : blur()));
  const t = useTheme();
  return <View style={{ flex: 1, minWidth: min }}><Label dim size={14}>{name}</Label><View style={{ backgroundColor: mix(t.panel, t.ink, 0.07), borderRadius: 9, paddingHorizontal: 8, marginTop: 4 }}><MathField id={id} kind="number" label={name} size={20} hint={hint} /></View></View>;
}
const Boxes = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{children}</View>;
const p = (x: number) => (Number.isNaN(x) ? '…' : `${formatNumber(Number(x.toFixed(9)), 7)}  (${formatNumber(Number((x * 100).toFixed(4)), 6)}%)`);

function Normal() {
  const [m, s, a, b, q] = useNumbers({ nm: 0, ns: 1, na: -1, nb: 1, np: 0.95 });
  const ok = s > 0;
  return (
    <>
      <Panel><Boxes><NumberBox id="nm" name="Mean" hint="0" next="ns" /><NumberBox id="ns" name="Standard deviation" hint="1" next="na" /><NumberBox id="na" name="From" hint="−1" next="nb" /><NumberBox id="nb" name="To" hint="1" next="np" /><NumberBox id="np" name="Find x below which this share falls" hint="0.95" /></Boxes></Panel>
      {!ok ? <ErrorText>The standard deviation has to be above 0</ErrorText> : <><Panel><Bell from={(a - m) / s} to={(b - m) / s} /></Panel><Readout><Facts rows={[[`Between ${f(a)} and ${f(b)}`, p(normalCdf(b, m, s) - normalCdf(a, m, s))], [`Below ${f(a)}`, p(normalCdf(a, m, s))], [`Above ${f(b)}`, p(1 - normalCdf(b, m, s))], [`${f(q)} of values fall below`, q > 0 && q < 1 ? f(Number(normalInverse(q, m, s).toFixed(8))) : 'use 0 to 1']]} /></Readout></>}
    </>
  );
}
function Binomial() {
  const [n, q, k] = useNumbers({ bn: 10, bp: 0.5, bk: 3 });
  const ok = Number.isInteger(n) && n > 0 && n <= 1000 && q >= 0 && q <= 1 && Number.isInteger(k) && k >= 0;
  return (
    <>
      <Panel><Boxes><NumberBox id="bn" name="Tries" hint="10" next="bp" /><NumberBox id="bp" name="Chance of success each time" hint="0.5" next="bk" /><NumberBox id="bk" name="Successes" hint="3" /></Boxes></Panel>
      {!ok ? <ErrorText>Use whole numbers for tries (up to 1000) and successes, and a chance from 0 to 1</ErrorText> : <Readout><Facts rows={[[`Exactly ${k}`, p(binomialPmf(k, n, q))], [`${k} or fewer`, p(binomialCdf(k, n, q))], [`${k} or more`, p(1 - binomialCdf(k - 1, n, q))], ['Expected successes', f(n * q)], ['Standard deviation', f(Math.sqrt(n * q * (1 - q)))]]} /></Readout>}
    </>
  );
}
function Poisson() {
  const [l, k] = useNumbers({ pl: 4, pk: 2 });
  const ok = l > 0 && l <= 100 && Number.isInteger(k) && k >= 0 && k < 150;
  return (
    <>
      <Panel><Boxes><NumberBox id="pl" name="Average count" hint="4" next="pk" /><NumberBox id="pk" name="Events" hint="2" /></Boxes></Panel>
      {!ok ? <ErrorText>Use an average from 0 to 100 and a whole number of events</ErrorText> : <Readout><Facts rows={[[`Exactly ${k}`, p(poissonPmf(k, l))], [`${k} or fewer`, p(poissonCdf(k, l))], [`${k} or more`, p(1 - poissonCdf(k - 1, l))]]} /></Readout>}
    </>
  );
}
