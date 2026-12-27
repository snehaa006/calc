import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { MathField } from '../math/MathField';
import { Button, Choices, ErrorText, Label, MathLine, Panel, Readout, Steps, ToolScroll } from '../components/ui';
import { blur, dropDoc, focusField, getDoc, setRow, useEnter, useTexts } from '../state/fields';
import { calcStore, memoryNow } from '../state/calc';
import { CalculusOp, SolveMode, toolStore } from '../state/tools';
import { useStore } from '../state/store';
import { CalcError, Node, freeVars, inlineFns, num, parse, vr } from '../engine/parse';
import { solveEquation, solveInequality, solveSystem } from '../engine/solve';
import { antiderivative, diff, resolveCalculus, simplify } from '../engine/symbolic';
import { limit, taylor } from '../engine/calculus';
import { compile } from '../engine/real';
import { evalExact, fracNode, recognize } from '../engine/exact';
import { Row, chars, toCells, toText } from '../math/cells';
import { intervalRow, numberRow, rootRow, rootsShown } from '../math/present';
import { typed } from '../math/editor';
import { MathView } from '../math/MathView';
import { useTheme } from '../look/theme';
import { mix } from '../look/color';

type Answer = { lines: Row[]; alt?: Row[]; note?: string; steps?: { text?: string; row?: Row }[] };
const say = (e: unknown) => (e instanceof CalcError ? e.message : "I couldn't work that out");
const env = () => ({ ...memoryNow(), vars: {}, exact: {} });
const text = (id: string) => toText(getDoc(id).row);
const read = (id: string) => parse(text(id), { fns: new Set(Object.keys(calcStore.get().fns)) });

export function SolveScreen() {
  const mode = useStore(toolStore, (s) => s.solve);
  return (
    <ToolScroll>
      <Choices<SolveMode> label="What to solve" value={mode} onChange={(solve) => { toolStore.set({ solve }); blur(); }} options={[{ id: 'equation', name: 'Equation' }, { id: 'system', name: 'System' }, { id: 'calculus', name: 'Calculus' }]} />
      <View style={{ paddingHorizontal: 10, gap: 12 }}>{mode === 'equation' ? <Equation /> : mode === 'system' ? <System /> : <Calculus />}</View>
    </ToolScroll>
  );
}

/** Runs work on demand and forgets the answer when the question changes. */
function useAnswer(watch: string, run: () => Answer) {
  const [state, setState] = useState<{ a?: Answer; error?: string; decimal?: boolean }>({});
  useEffect(() => { setState({}); }, [watch]);
  const go = () => { try { setState({ a: run() }); blur(); } catch (e) { setState({ error: say(e) }); } };
  const view = state.error ? <ErrorText>{state.error}</ErrorText> : state.a ? (
    <Readout>
      <View testID="solution" style={{ gap: 10 }}>{(state.decimal && state.a.alt ? state.a.alt : state.a.lines).map((r, i) => <MathLine key={i} row={r} size={27} />)}</View>
      {state.a.note ? <Label>{state.a.note}</Label> : null}
      {state.a.alt ? <Button quiet title={state.decimal ? 'Show exact' : 'Show decimals'} onPress={() => setState({ ...state, decimal: !state.decimal })} style={{ alignSelf: 'flex-start' }} /> : null}
      {state.a.steps ? <Steps lines={state.a.steps} /> : null}
    </Readout>
  ) : null;
  return { go, view };
}

function Equation() {
  const unknown = useStore(toolStore, (s) => s.unknown);
  const [src] = useTexts(['eq']);
  let letters: string[] = [];
  try { letters = [...freeVars(inlineFns(read('eq'), calcStore.get().fns))].sort(); } catch { /* still typing */ }
  const v = letters.includes(unknown) ? unknown : letters.includes('x') ? 'x' : letters[0] ?? 'x';
  const { go, view } = useAnswer(`${src}|${v}`, () => {
    const n = read('eq');
    if (n.t === 'cmp' && !(n.ops.length === 1 && n.ops[0] === '=')) {
      const set = solveInequality(n, v, env());
      const all = set.length === 1 && set[0].lo === -Infinity && set[0].hi === Infinity;
      return { lines: all ? [] : set.map((s) => intervalRow(v, s)), note: !set.length ? `No ${v} makes this true` : all ? `True for every ${v}` : set.length > 1 ? 'Any of these ranges works' : undefined };
    }
    const s = solveEquation(n, v, env());
    return { ...rootsShown(v, s.roots), note: s.note, steps: s.steps.map((l) => ({ text: l.text, row: l.math && toCells(l.math) })) };
  });
  useEnter('eq', go);
  return (
    <>
      <Panel>
        <MathField id="eq" kind="algebra" label="Equation" size={26} hint="x² − 5x + 6 = 0" />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {letters.length > 1 ? <View style={{ flex: 1, marginHorizontal: -14 }}><Choices label="Solve for" value={v} onChange={(u) => toolStore.set({ unknown: u })} options={letters.map((l) => ({ id: l, name: `for ${l}` }))} /></View> : <View />}
          <Button title="Solve" onPress={go} />
        </View>
      </Panel>
      {view}
      {!src && <Try id="eq" items={['2x+7=15', 'x^2 −5x+6=0', 'x^3 −6x^2 +11x=6', 'x^2 −x−6>0', 'ax^2 +bx+c=0', 'sin(x)=x/2']} />}
    </>
  );
}

function Try({ id, items }: { id: string; items: string[] }) {
  return (
    <View style={{ gap: 8, paddingHorizontal: 4 }}>
      <Label dim>Or try one of these</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{items.map((s) => <TryChip key={s} s={s} go={() => { setRow(id, typed(s)); focusField(id, 'algebra'); }} />)}</View>
    </View>
  );
}
function TryChip({ s, go }: { s: string; go: () => void }) {
  const t = useTheme();
  return <Pressable onPress={go} accessibilityRole="button" accessibilityLabel={`Try ${s}`} style={{ backgroundColor: t.panel, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 }}><MathView row={typed(s)} size={18} color={t.ink} /></Pressable>;
}

function System() {
  const count = useStore(toolStore, (s) => s.system);
  const ids = Array.from({ length: count }, (_, i) => `sys${i + 1}`);
  const texts = useTexts(ids);
  const { go, view } = useAnswer(texts.join('|'), () => {
    const filled = ids.filter((id) => text(id));
    if (filled.length < 2) throw new CalcError('Fill in at least two equations');
    const eqs = filled.map(read);
    const r = solveSystem(eqs, { ...env(), angle: 'rad' });
    const lines = r.solutions.flatMap((s, i) => [...(r.solutions.length > 1 ? [chars(`Solution ${i + 1}`)] : []), ...s.map((z, k): Row => [{ c: r.vars[k] }, { c: '=' }, ...(z.node ? toCells(z.node) : rootRow('', z).slice(2))])]);
    return { lines, note: r.note };
  });
  return (
    <>
      <Panel>
        {ids.map((id, i) => <SystemLine key={id} id={id} hint={['x + y = 10', 'x − y = 2', 'x + z = 7', 'w + z = 9'][i]} next={ids[i + 1]} go={go} />)}
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {count < 4 && <Button quiet title="Add equation" onPress={() => { toolStore.set({ system: count + 1 }); focusField(`sys${count + 1}`, 'algebra'); }} />}
            {count > 2 && <Button quiet title="Remove" onPress={() => { dropDoc(`sys${count}`); toolStore.set({ system: count - 1 }); }} />}
          </View>
          <Button title="Solve" onPress={go} />
        </View>
      </Panel>
      {view}
    </>
  );
}
function SystemLine({ id, hint, next, go }: { id: string; hint: string; next?: string; go: () => void }) {
  useEnter(id, () => (next && !text(next) ? focusField(next, 'algebra') : go()));
  return <MathField id={id} kind="algebra" label="Equation in the system" size={23} hint={hint} />;
}

const OPS: { id: CalculusOp; name: string }[] = [{ id: 'derivative', name: 'Derivative' }, { id: 'integral', name: 'Integral' }, { id: 'area', name: 'Area' }, { id: 'limit', name: 'Limit' }, { id: 'series', name: 'Series' }];

function Calculus() {
  const t = useTheme();
  const { calculus: op, side } = useStore(toolStore, (s) => s);
  const texts = useTexts(['cal', 'calA', 'calB']);
  const { go, view } = useAnswer([...texts, op, side].join('|'), () => {
    const e = { ...env(), angle: 'rad' as const };
    let f = simplifySafe(resolveCalculus(inlineFns(read('cal'), e.fns), 'rad'));
    if (f.t === 'cmp') { if (f.args[0].t === 'var' && f.args[0].n === 'y') f = f.args[1]; else throw new CalcError('Type just the function, without an = sign'); }
    const letters = freeVars(f);
    const v = letters.has('x') || !letters.size ? 'x' : [...letters][0];
    const value = (id: string, name: string, fallback?: Node): Node => { if (!text(id)) { if (fallback) return fallback; throw new CalcError(`Fill in ${name}`); } return read(id); };
    const at = (n: Node) => { const x = compile(n, e)({}); if (Number.isNaN(x)) throw new CalcError('That point has no value'); return x; };
    const shown = (x: number): Row => { const n = recognize(x); return n ? toCells(n) : numberRow(x); };
    if (op === 'derivative') {
      const d = diff(f, v);
      const lines: Row[] = [[{ f: 'deriv', s: [[{ c: v }], toCells(f), []] }, { c: '=' }], toCells(d)];
      const steps: Answer['steps'] = [];
      if (text('calA')) {
        const a = read('calA'), x = at(a), y = compile(f, e)({ [v]: x }), m = compile(d, e)({ [v]: x });
        steps.push({ text: `Slope at ${v} = ${toPlain(x)}`, row: shown(m) });
        if (isFinite(m) && isFinite(y)) {
          const ma = recognize(m) ?? num(Number(m.toPrecision(8))), c = y - m * x, ca = recognize(c) ?? num(Number(c.toPrecision(8)));
          steps.push({ text: 'Tangent line there', row: [{ c: 'y' }, { c: '=' }, ...toCells(simplifySafe({ t: 'bin', op: '+', a: { t: 'bin', op: '*', a: ma, b: vr(v) }, b: ca }))] });
        }
      }
      return { lines, steps };
    }
    if (op === 'integral') {
      const F = antiderivative(f, v);
      if (!F) throw new CalcError("There's no simple formula I can find for this one. Try Area to get a number between two limits");
      return { lines: [[{ f: 'int', s: [[], [], toCells(f), [{ c: v }]] }, { c: '=' }], [...toCells(F), { c: '+' }, { c: 'C' }]] };
    }
    if (op === 'area') {
      const lo = value('calA', 'where to start'), hi = value('calB', 'where to stop');
      const integral: Node = { t: 'bind', f: 'int', v, body: f, lo, hi };
      const x = compile(integral, e)({});
      if (Number.isNaN(x)) throw new CalcError("That integral doesn't settle on a number");
      const F = antiderivative(f, v);
      return { lines: [[...toCells(integral), { c: '=' }], shown(x)], alt: recognize(x) && !Number.isInteger(x) ? [[...toCells(integral), { c: '=' }], numberRow(x)] : undefined, steps: F ? [{ text: 'Using the antiderivative', row: toCells(F) }] : undefined };
    }
    if (op === 'limit') {
      const x = at(value('calA', `what ${v} approaches`)), r = limit(f, v, x, side, e);
      if (!Number.isNaN(r.value)) return { lines: [shown(r.value)], note: `As ${v} approaches ${toPlain(x)}${side === 'both' ? '' : ` from the ${side}`}` };
      const part = (y: number) => (Number.isNaN(y) ? 'nothing in particular' : toPlain(y));
      return { lines: [], note: side === 'both' && isFinite(x) ? `No limit. It heads to ${part(r.left)} from the left and ${part(r.right)} from the right` : "No limit. The value doesn't settle" };
    }
    const order = text('calB') ? Math.round(at(read('calB'))) : 5;
    if (order < 1 || order > 9) throw new CalcError('Pick a highest power from 1 to 9');
    const center = value('calA', 'the centre', num(0)), ex = evalExact(center);
    return { lines: [toCells(taylor(f, v, ex ? fracNode(ex) : center, order, e))], note: `Up to power ${order}, around ${v} = ${toPlain(at(center))}` };
  });
  useEnter('cal', go); useEnter('calA', go); useEnter('calB', go);
  const boxes = ({ derivative: [['calA', 'At x = (optional)']], integral: [], area: [['calA', 'From x ='], ['calB', 'To x =']], limit: [['calA', 'x approaches']], series: [['calA', 'Around x ='], ['calB', 'Highest power']] } as Record<CalculusOp, [string, string][]>)[op];
  const hints: Record<string, string> = op === 'series' ? { calA: '0', calB: '5' } : {};
  return (
    <>
      <View style={{ marginHorizontal: -10 }}><Choices label="Calculus tool" options={OPS} value={op} onChange={(calculus) => toolStore.set({ calculus })} /></View>
      <Panel>
        <MathField id="cal" kind="algebra" label="Function of x" size={26} hint="x² sin(x)" />
        {boxes.length > 0 && <View style={{ flexDirection: 'row', gap: 14 }}>{boxes.map(([id, name]) => <View key={id} style={{ flex: 1 }}><Label dim size={14}>{name}</Label><View style={{ backgroundColor: mix(t.panel, t.ink, 0.07), borderRadius: 9, paddingHorizontal: 8, marginTop: 4 }}><MathField id={id} kind="algebra" label={name} size={21} hint={hints[id]} /></View></View>)}</View>}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          {op === 'limit' ? <View style={{ flex: 1, marginLeft: -14 }}><Choices label="Side" value={side} onChange={(s) => toolStore.set({ side: s })} options={[{ id: 'both', name: 'Both sides' }, { id: 'left', name: 'Left' }, { id: 'right', name: 'Right' }]} /></View> : <View />}
          <Button title="Work it out" onPress={go} />
        </View>
      </Panel>
      {view}
    </>
  );
}
const simplifySafe = (n: Node) => (n.t === 'cmp' ? n : simplify(n));
const toPlain = (x: number) => (x === Infinity ? '∞' : x === -Infinity ? '−∞' : String(Number(x.toPrecision(8))).replace('-', '−'));
