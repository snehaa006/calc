import React from 'react';
import { Pressable, View } from 'react-native';
import { Choices, ErrorText, Label, Panel, Readout, ToolScroll } from '../components/ui';
import { MathField } from '../math/MathField';
import { Facts, NumberBox } from './StatsScreen';
import { toolStore } from '../state/tools';
import { useStore } from '../state/store';
import { blur, setRow, useEnter, useTexts } from '../state/fields';
import { useNumbers } from '../state/numbers';
import { BASES, CATEGORIES, Category, compound, convert, emi, parseBase, showBase, sip } from '../engine/units';
import { formatNumber } from '../engine/format';
import { chars } from '../math/cells';
import { useTheme } from '../theme/theme';

const EXTRA = [{ id: 'bases', name: 'Number bases' }, { id: 'tip', name: 'Bill split' }, { id: 'discount', name: 'Discount' }, { id: 'loan', name: 'Loan EMI' }, { id: 'growth', name: 'Savings' }];

export function ConvertScreen() {
  const id = useStore(toolStore, (s) => s.convert);
  const cat = CATEGORIES.find((c) => c.id === id);
  return (
    <ToolScroll>
      <Choices label="What to convert" value={id} onChange={(convert) => { toolStore.set({ convert }); blur(); }} options={[...CATEGORIES.map((c) => ({ id: c.id, name: c.name })), ...EXTRA]} />
      <View style={{ paddingHorizontal: 10, gap: 12 }}>{cat ? <Units key={id} cat={cat} /> : id === 'bases' ? <Bases /> : id === 'tip' ? <Tip /> : id === 'discount' ? <Discount /> : id === 'loan' ? <Loan /> : <Growth />}</View>
    </ToolScroll>
  );
}

function Units({ cat }: { cat: Category }) {
  const t = useTheme();
  const units = useStore(toolStore, (s) => s.units);
  const [from] = units[cat.id] ?? cat.start;
  const unit = cat.units.find((u) => u.id === from) ?? cat.units[0];
  const [x] = useNumbers({ unit: 1 });
  useEnter('unit', blur);
  const [first, second] = cat.start;
  const lead = cat.units.find((u) => u.id === (unit.id === first ? second : first))!;
  const show = (u: typeof unit) => (Number.isNaN(x) ? '…' : formatNumber(convert(x, unit, u), 9));
  return (
    <>
      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><MathField id="unit" kind="number" label="Amount" size={34} hint="1" style={{ flex: 1 }} /><Label size={24} bold>{unit.id}</Label></View>
        <View style={{ marginHorizontal: -14 }}><Choices label="From unit" value={unit.id} options={cat.units.map((u) => ({ id: u.id, name: u.id }))} onChange={(u) => toolStore.set((s) => ({ units: { ...s.units, [cat.id]: [u, second] } }))} /></View>
      </Panel>
      <Readout>
        <Label size={32}>{`${show(lead)} ${lead.id}`}</Label>
        <View>
          {cat.units.filter((u) => u.id !== unit.id && u.id !== lead.id).map((u) => (
            <View key={u.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 7, borderTopWidth: 1, borderColor: t.lcdLine }}><Label style={{ color: t.lcdDim }}>{u.name}</Label><Label bold style={{ flexShrink: 1, textAlign: 'right' }}>{`${show(u)} ${u.id}`}</Label></View>
          ))}
        </View>
      </Readout>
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
