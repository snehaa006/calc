import React, { useEffect, useState } from 'react';
import { BackHandler, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Choices, ErrorText, Heading, Label, PageTitle, Panel, Readout, ToolScroll } from '../components/ui';
import { KeyGrid } from '../components/KeyGrid';
import { Glyph } from '../look/glyphs';
import { Icon } from '../look/sprites';
import { tick } from '../fx/tick';
import { MathField } from '../math/MathField';
import { Facts, NumberBox } from './StatsScreen';
import { toolStore } from '../state/tools';
import { useStore } from '../state/store';
import { blur, setRow, useEnter, useTexts } from '../state/fields';
import { useNumbers } from '../state/numbers';
import { BASES, CATEGORIES, Category, Unit, compound, convert, emi, parseBase, showBase, sip } from '../engine/units';
import { formatNumber } from '../engine/format';
import { chars } from '../math/cells';
import { useTheme } from '../look/theme';

const EXTRA = [{ id: 'bases', name: 'Number bases', sign: '01', about: 'Binary, octal, decimal, hex' }, { id: 'tip', name: 'Bill split', sign: 'tip', about: 'Add a tip and share it out' }, { id: 'discount', name: 'Discount', sign: 'discount', about: 'What you pay after money off' }, { id: 'loan', name: 'Loan EMI', sign: 'loan', about: 'What a loan costs each month' }, { id: 'growth', name: 'Savings', sign: 'growth', about: 'What your money grows into' }];
const home = () => { blur(); toolStore.set({ converting: null }); };

export function ConvertScreen() {
  const id = useStore(toolStore, (s) => s.converting), { width } = useWindowDimensions(), w = Math.min(520, width) - 20;
  useEffect(() => { if (!id) return; const sub = BackHandler.addEventListener('hardwareBackPress', () => { home(); return true; }); return () => sub.remove(); }, [id]);
  const cat = CATEGORIES.find((c) => c.id === id), extra = EXTRA.find((e) => e.id === id), go = (converting: string) => { blur(); toolStore.set({ converting }); };
  return (
    <ToolScroll key={id ?? 'home'} style={{ paddingHorizontal: 10 }}>
      {cat || extra ? <>
        <PageTitle title={(cat ?? extra)!.name} about={extra?.about} back="All conversions" onBack={home} />
        {cat ? <Units cat={cat} /> : id === 'bases' ? <Bases /> : id === 'tip' ? <Tip /> : id === 'discount' ? <Discount /> : id === 'loan' ? <Loan /> : <Growth />}
      </> : <>
        <Heading>Units</Heading>
        <KeyGrid width={w} items={[...CATEGORIES.map((c) => ({ id: c.id, name: c.name, sign: c.id })), { id: 'bases', name: 'Number bases', sign: '01' }]} onPick={go} />
        <Heading>Money</Heading>
        <KeyGrid width={w} items={EXTRA.filter((e) => e.id !== 'bases').map((e) => ({ id: e.id, name: e.name, sign: e.sign, look: 'op' as const }))} onPick={go} />
      </>}
    </ToolScroll>
  );
}

/** Two cards and an arrow: this much of one thing is that much of another. */
function Units({ cat }: { cat: Category }) {
  const t = useTheme();
  const saved = useStore(toolStore, (s) => s.units[cat.id]) ?? cat.start, [choosing, choose] = useState<'from' | 'to' | null>(null), [all, setAll] = useState(false);
  const from = cat.units.find((u) => u.id === saved[0]) ?? cat.units[0], other = cat.start.find((x) => x !== from.id)!, to = cat.units.find((u) => u.id === saved[1] && u.id !== from.id) ?? cat.units.find((u) => u.id === other)!;
  const [x] = useNumbers({ unit: 1 });
  useEnter('unit', blur);
  const set = (a: Unit, b: Unit) => { toolStore.set((s) => ({ units: { ...s.units, [cat.id]: [a.id, b.id] } })); choose(null); };
  const say = (v: number, a: Unit, b: Unit, digits = 9) => (Number.isNaN(v) ? '…' : formatNumber(convert(v, a, b), digits));
  // Picking the unit that's already on the other card swaps the two.
  const pick = (u: Unit) => (choosing === 'from' ? set(u, u.id === to.id ? from : to) : set(u.id === from.id ? to : from, u));
  const answer = say(x, from, to), big = Math.min(38, 300 / Math.max(6, answer.length + to.id.length * 0.7) / 0.58);
  const unitButton = (u: Unit, side: 'from' | 'to') => { const c = t.keys.fn, on = choosing === side; return (
    <Pressable testID={`unit-${side}`} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${side === 'from' ? 'From' : 'To'} ${u.name}. Tap to change`} onPress={() => { tick(); blur(); choose(on ? null : side); }} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 14, borderRadius: t.shape === 'pixel' || t.shape === 'comic' ? 4 : 20, backgroundColor: c.face, borderWidth: t.shape === 'chalk' ? 1.5 : 0, borderColor: c.ink }}>
      <Text style={{ color: c.ink, fontFamily: t.font.bold, fontSize: 16 * t.font.scale }}>{u.name}</Text><View style={{ transform: [{ rotate: on ? '180deg' : '0deg' }] }}><Icon name="down" size={14} color={c.ink} /></View>
    </Pressable>
  ); };
  const list = choosing && (
    <Panel style={{ paddingVertical: 4, gap: 0 }}>
      {cat.units.map((u, i) => { const on = u.id === (choosing === 'from' ? from : to).id; return <Pressable key={u.id} testID={`pick-${u.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tick(); pick(u); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46, borderTopWidth: i ? 1 : 0, borderColor: t.line, opacity: pressed ? 0.6 : 1 })}><Label bold={on} size={16}>{u.name}</Label><Label dim={!on} bold={on} size={16}>{u.id}</Label></Pressable>; })}
    </Panel>
  );
  return (
    <>
      <Panel>
        {unitButton(from, 'from')}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><MathField id="unit" kind="number" label="Amount" size={38} hint="1" style={{ flex: 1 }} /><Label size={24} bold>{from.id}</Label></View>
      </Panel>
      {choosing === 'from' && list}
      <View style={{ alignItems: 'center', marginVertical: -26, zIndex: 2 }}>
        <Pressable testID="swap" accessibilityRole="button" accessibilityLabel="Swap the two units" hitSlop={6} onPress={() => { tick(); set(to, from); }} style={{ width: 50, height: 50, borderRadius: t.shape === 'pixel' || t.shape === 'comic' ? 6 : 25, backgroundColor: t.keys.go.face, borderWidth: 4, borderColor: t.body, alignItems: 'center', justifyContent: 'center' }}><Glyph name="swap" size={24} color={t.keys.go.ink} /></Pressable>
      </View>
      <Readout>
        {unitButton(to, 'to')}
        <View testID="converted" style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', minHeight: 50 }}><Text style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: big * t.font.scale }}>{answer}</Text><Label size={24} bold>{to.id}</Label></View>
        <Label dim size={14}>{`1 ${from.id} = ${say(1, from, to, 7)} ${to.id}`}</Label>
      </Readout>
      {choosing === 'to' && list}
      {cat.units.length > 2 && !choosing && (
        <Panel style={{ paddingVertical: 4, gap: 0 }}>
          <Pressable testID="all-units" accessibilityRole="button" accessibilityState={{ expanded: all }} onPress={() => { tick(); setAll(!all); }} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}><Label bold size={16}>{`In all ${cat.units.length} units`}</Label><View style={{ transform: [{ rotate: all ? '180deg' : '0deg' }] }}><Icon name="down" size={16} color={t.ink} /></View></Pressable>
          {all && cat.units.filter((u) => u.id !== from.id).map((u) => <Pressable key={u.id} accessibilityRole="button" accessibilityLabel={`${u.name}, ${say(x, from, u)}`} onPress={() => { tick(); set(from, u); }} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 44, borderTopWidth: 1, borderColor: t.line }}><Label dim={u.id !== to.id} bold={u.id === to.id}>{u.name}</Label><Label bold style={{ flexShrink: 1, textAlign: 'right' }}>{`${say(x, from, u)} ${u.id}`}</Label></Pressable>)}
        </Panel>
      )}
    </>
  );
}

function Bases() {
  const t = useTheme();
  const base = useStore(toolStore, (s) => s.base);
  const [text] = useTexts(['base']);
  useEnter('base', blur);
  const n = parseBase(text.replace(/\s/g, ''), base);
  const pick = (b: typeof base) => { if (n !== null) setRow('base', chars(showBase(n, b).replace(/[ ,]/g, ''))); toolStore.set({ base: b }); };
  return (
    <>
      <Panel>
        <View style={{ marginHorizontal: -14 }}><Choices label="Typed in" value={String(base)} onChange={(b) => pick(Number(b) as typeof base)} options={BASES.map((b) => ({ id: String(b.id), name: b.name }))} /></View>
        <MathField id="base" kind="hex" label="Whole number" size={30} hint={{ 2: '1010', 8: '755', 10: '255', 16: 'FF' }[base]} />
      </Panel>
      {text && n === null ? <ErrorText>{`Use only ${base === 16 ? '0 to 9 and A to F' : `0 to ${base - 1}`} here`}</ErrorText> : null}
      {n !== null && <Readout>{BASES.filter((b) => b.id !== base).map((b) => <Pressable key={b.id} onPress={() => pick(b.id)} style={{ paddingVertical: 5 }}><Label size={14} style={{ color: t.lcdDim }}>{b.name}</Label><Label size={22}>{showBase(n, b.id)}</Label></Pressable>)}</Readout>}
    </>
  );
}

const money = (x: number) => (Number.isNaN(x) ? '…' : formatNumber(Number(x.toFixed(2)), 14));
const Boxes = ({ children }: { children: React.ReactNode }) => <Panel><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{children}</View></Panel>;
const Big = ({ name, value }: { name: string; value: number }) => <View><Label size={14}>{name}</Label><Label size={32}>{money(value)}</Label></View>;

function Tip() {
  const [bill, tip, people] = useNumbers({ tb: 1200, tt: 10, tp: 4 });
  const total = bill * (1 + tip / 100);
  return (
    <>
      <Boxes><NumberBox id="tb" name="Bill" hint="1200" next="tt" /><NumberBox id="tt" name="Tip %" hint="10" next="tp" /><NumberBox id="tp" name="People" hint="4" /></Boxes>
      {people > 0 ? <Readout><Big name="Each person pays" value={total / people} /><Facts rows={[['Tip', money(total - bill)], ['Total', money(total)]]} /></Readout> : <ErrorText>Enter at least one person</ErrorText>}
    </>
  );
}
function Discount() {
  const [price, off, tax] = useNumbers({ dp: 2499, dd: 30, dt: 0 });
  const cut = price * (1 - off / 100);
  return (
    <>
      <Boxes><NumberBox id="dp" name="Price" hint="2499" next="dd" /><NumberBox id="dd" name="Discount %" hint="30" next="dt" /><NumberBox id="dt" name="Tax added after %" hint="0" /></Boxes>
      <Readout><Big name="You pay" value={cut * (1 + tax / 100)} /><Facts rows={[['You save', money(price - cut)], ['Tax', money((cut * tax) / 100)]]} /></Readout>
    </>
  );
}
function Loan() {
  const [amount, rate, years] = useNumbers({ la: 1000000, lr: 8.5, ly: 20 });
  const monthly = emi(amount, rate, years * 12), total = monthly * years * 12;
  return (
    <>
      <Boxes><NumberBox id="la" name="Loan amount" hint="1000000" next="lr" /><NumberBox id="lr" name="Interest % per year" hint="8.5" next="ly" /><NumberBox id="ly" name="Years" hint="20" /></Boxes>
      {years > 0 && rate >= 0 ? <Readout><Big name="Monthly payment" value={monthly} /><Facts rows={[['Total interest', money(total - amount)], ['Total paid', money(total)]]} /></Readout> : <ErrorText>Years must be above 0, and interest can't be negative</ErrorText>}
    </>
  );
}
function Growth() {
  const [start, monthly, rate, years] = useNumbers({ gs: 10000, gm: 1000, gr: 12, gy: 10 });
  const lump = compound(start, rate, years, 12), saved = sip(monthly, rate, years), put = start + monthly * years * 12;
  return (
    <>
      <Boxes><NumberBox id="gs" name="Starting amount" hint="10000" next="gm" /><NumberBox id="gm" name="Added every month" hint="1000" next="gr" /><NumberBox id="gr" name="Growth % per year" hint="12" next="gy" /><NumberBox id="gy" name="Years" hint="10" /></Boxes>
      <Readout><Big name="Worth in the end" value={lump + saved} /><Facts rows={[['You put in', money(put)], ['Growth', money(lump + saved - put)]]} /></Readout>
      <Label dim size={13}>Compounded monthly, with each deposit at the start of the month.</Label>
    </>
  );
}
