import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Button, Choices, ErrorText, Label, Panel, Readout, ToolScroll } from '../components/ui';
import { NumberBox } from './StatsScreen';
import { AbacusPage, Controls, celebrate } from './AbacusPage';
import { ByHeart } from './ByHeart';
import { Drawing } from '../tricks/drawings';
import { TRICKS, problem, trickById } from '../tricks/library';
import { GROUPS, Group, Trick } from '../tricks/types';
import { suggest } from '../tricks/suggest';
import { closeTrick, fieldId, openTrick, plainRow, trickStore } from '../state/tricks';
import { calcStore } from '../state/calc';
import { useStore } from '../state/store';
import { blur, focusField, setRow, useEnter, useTexts } from '../state/fields';
import { readNumber } from '../state/numbers';
import { MathField } from '../math/MathField';
import { MathView } from '../math/MathView';
import { fit, toText } from '../math/cells';
import { Icon } from '../look/sprites';
import { useInk, useTheme } from '../look/theme';
import { mix } from '../look/color';
import { Enter } from '../fx/Enter';
import { bus } from '../fx/bus';
import { chaosNow } from '../state/look';

export function TricksScreen() {
  const open = useStore(trickStore, (s) => s.open);
  const { width } = useWindowDimensions(), w = Math.min(520, width) - 20;
  useEffect(() => { if (!open) return; const sub = BackHandler.addEventListener('hardwareBackPress', () => { closeTrick(); return true; }); return () => sub.remove(); }, [open]);
  const t = open ? trickById(open) : null;
  return (
    <ToolScroll key={open ?? 'home'} style={{ paddingHorizontal: 10 }}>
      {!open ? <Home /> : <><Back title={t?.name ?? ({ abacus: 'Abacus', sprint: '60-second sprint', heart: 'Know by heart' } as Record<string, string>)[open] ?? ''} />{t ? <Lesson t={t} w={w} /> : open === 'abacus' ? <AbacusPage w={w} /> : open === 'sprint' ? <Sprint /> : <ByHeart />}</>}
    </ToolScroll>
  );
}

function Back({ title }: { title: string }) {
  const t = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Pressable testID="back" accessibilityRole="button" accessibilityLabel="All tricks" hitSlop={8} onPress={closeTrick} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.keys.fn.face, alignItems: 'center', justifyContent: 'center' }}><Icon name="left" size={18} color={t.keys.fn.ink} /></Pressable><Text accessibilityRole="header" style={{ flex: 1, color: t.bodyInk, fontFamily: t.font.bold, fontSize: 24 * t.font.scale }}>{title}</Text></View>;
}

/** Which tricks suit the last thing worked out on the Calc tab. */
export function useTips(): { ask: string; row: ReturnType<typeof calcStore.get>['history'][number]['row']; tips: ReturnType<typeof suggest> } | null {
  const last = useStore(calcStore, (s) => s.history[s.history.length - 1]), angle = useStore(calcStore, (s) => s.angle);
  return useMemo(() => { if (!last) return null; const ask = toText(last.row), tips = suggest(ask, angle); return tips.length ? { ask, row: last.row, tips } : null; }, [last, angle]);
}

function Home() {
  const t = useTheme(), group = useStore(trickStore, (s) => s.group), best = useStore(trickStore, (s) => s.best), done = useStore(trickStore, (s) => s.lessons.length), tips = useTips();
  const list = TRICKS.filter((k) => group === 'all' || k.group === group);
  const tile = (id: string, name: string, about: string, look: 'go' | 'op' | 'wipe' | 'num') => { const c = t.keys[look], line = t.shape === 'chalk'; return (
    <Pressable key={id} testID={`open-${id}`} accessibilityRole="button" onPress={() => openTrick(id)} style={{ flexBasis: '47%', flexGrow: 1, minHeight: 92, borderRadius: t.shape === 'pixel' || t.shape === 'comic' ? 4 : 14, backgroundColor: c.face, borderBottomWidth: 4, borderColor: line ? c.ink : c.edge, borderWidth: line ? 1.5 : 0, padding: 12, justifyContent: 'space-between' }}>
      <Text style={{ color: c.ink, fontFamily: t.font.bold, fontSize: 19 * t.font.scale }}>{name}</Text><Text style={{ color: c.ink, fontFamily: t.font.regular, fontSize: 14 * t.font.scale }}>{about}</Text>
    </Pressable>
  ); };
  return (
    <>
      {tips && (
        <Readout>
          <Label dim size={14}>You just worked out</Label>
          <MathView row={tips.row} size={fit(tips.row, 28, 18)} color={t.lcdInk} />
          <Label>You could have done it by hand:</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{tips.tips.map((x, i) => <Button key={x.id} quiet={i > 0} title={trickById(x.id)!.name} onPress={() => openTrick(x.id, x.args)} />)}</View>
        </Readout>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tile('abacus', 'Abacus', done ? `${done} of 7 lessons done` : 'Learn it from the first bead', 'go')}{tile('sprint', '60-second sprint', best ? `Your best: ${best}` : 'No calculator. Go.', 'wipe')}{tile('heart', 'Know by heart', 'Squares, logs, fractions', 'op')}{tile('slide', 'Slide rule', 'What came before this', 'num')}
      </View>
      <View style={{ marginHorizontal: -10 }}><Choices<Group | 'all'> label="Kind of trick" options={[{ id: 'all', name: `All ${TRICKS.length}` }, ...GROUPS]} value={group} onChange={(g) => trickStore.set({ group: g })} /></View>
      <Panel style={{ paddingVertical: 4, gap: 0 }}>{list.map((k, i) => <Item key={k.id} k={k} first={!i} />)}</Panel>
    </>
  );
}
function Item({ k, first }: { k: Trick; first: boolean }) {
  const t = useTheme(), { ink, dim } = useInk();
  return (
    <Pressable testID={`trick-${k.id}`} accessibilityRole="button" onPress={() => openTrick(k.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: first ? 0 : 1, borderColor: t.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1, gap: 1 }}><Text style={{ color: ink, fontFamily: t.font.bold, fontSize: 16 * t.font.scale }}>{k.name}</Text><Text style={{ color: dim, fontFamily: t.font.regular, fontSize: 14 * t.font.scale }}>{k.hook}</Text></View>
      <Icon name="right" size={12} color={dim} />
    </Pressable>
  );
}

function Lesson({ t: k, w }: { t: Trick; w: number }) {
  const t = useTheme();
  const ids = k.inputs.map((_, i) => fieldId(k.id, i)), texts = useTexts(ids), key = texts.join('|');
  const args = useMemo(() => key.split('|').map(readNumber), [key]);
  const wrong = problem(k, args), work = useMemo(() => (wrong ? null : k.work(args)), [k, args, wrong]);
  const [i, setI] = useState(0), [on, setOn] = useState(false), [why, setWhy] = useState(false), [quiz, setQuiz] = useState(false);
  const box = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => { setI(0); setOn(false); }, [key]);
  const n = work?.steps.length ?? 0, last = i >= n - 1;
  useEffect(() => { if (!on || !work) return; if (last) { setOn(false); celebrate(box.current); return; } const next = setTimeout(() => setI(i + 1), 2200); return () => clearTimeout(next); }, [on, i, last, work]);
  const step = work?.steps[Math.min(i, n - 1)];
  const deal = () => k.deal(Math.random).forEach((v, j) => setRow(ids[j], plainRow(v)));
  const real = k.estimate && !wrong ? k.estimate.real(args) : null;
  if (quiz) return <Quiz k={k} onStop={() => { blur(); setQuiz(false); }} />;
  return (
    <>
      <Label>{k.hook}</Label>
      <Panel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{k.inputs.map((x, j) => <NumberBox key={ids[j]} id={ids[j]} name={x.label} hint={String(k.start[j])} next={ids[j + 1]} />)}</View>
        <View style={{ flexDirection: 'row', gap: 8 }}><Button quiet title="Other numbers" onPress={deal} />{k.quiz !== false && <Button quiet title="Practise" onPress={() => { blur(); setQuiz(true); }} />}</View>
      </Panel>
      {wrong ? <ErrorText>{wrong}</ErrorText> : null}
      {work && step && (
        <Readout>
          <Text testID="ask" style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 24 * t.font.scale }}>{k.ask(args)}</Text>
          {k.draw && <Drawing kind={k.draw} args={args} step={i} w={w - 28} />}
          {step.show ? <View ref={box} collapsable={false} style={{ minHeight: 56, justifyContent: 'center' }}><Pop id={`${key}${i}`} seed={i * 31 + key.length}><Text testID="shown" adjustsFontSizeToFit numberOfLines={2} style={{ color: last ? t.accent : t.lcdInk, fontFamily: t.font.bold, fontSize: (step.show.length > 18 ? 24 : 36) * t.font.scale }}>{step.show}</Text></Pop></View> : <View ref={box} collapsable={false} />}
          <View style={{ minHeight: 66 }}><Label size={17}>{step.say}</Label></View>
          <Controls i={i} n={n} on={on} setI={(x) => { setOn(false); setI(x); if (x === n - 1 && x !== i) celebrate(box.current); }} play={() => { if (last) setI(0); setOn(!on); }} />
          {last && <Label dim size={14}>{real !== null ? `The calculator says ${Number(real.toPrecision(6))}${/≈/.test(work.answer) ? `, so you’re within ${Math.max(0.01, Number(((Math.abs(estimated(work.answer) - real) / Math.abs(real)) * 100).toFixed(2)))}%.` : '.'}` : `The calculator agrees: ${k.truth(args)}.`}</Label>}
        </Readout>
      )}
      <Panel>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: why }} onPress={() => setWhy(!why)}><Text style={{ color: t.ink, fontFamily: t.font.bold, fontSize: 16 * t.font.scale, textDecorationLine: 'underline' }}>{why ? 'Why it works' : 'Why does this work?'}</Text></Pressable>
        {why && <Label>{k.why}</Label>}
        <Label dim size={14}>{k.from}</Label>
      </Panel>
    </>
  );
}
const estimated = (s: string) => Number(s.replace(/[^\d.−-]/g, '').replace('−', '-'));
const Pop = ({ id, seed, children }: { id: string; seed: number; children: React.ReactNode }) => (chaosNow() === 'calm' ? <View>{children}</View> : <View style={{ alignItems: 'flex-start' }}><Enter key={id} seed={seed}>{children}</Enter></View>);

const same = (typed: string, truth: string) => { const a = readNumber(typed), b = Number(truth.replace(/[^\d.−-]/g, '').replace('−', '-')); return Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)); };

function AnswerBox({ onEnter }: { onEnter: () => void }) {
  const t = useTheme();
  useEnter('quiz', onEnter);
  return <View style={{ backgroundColor: mix(t.lcd, t.lcdInk, 0.09), borderRadius: 9, paddingHorizontal: 10 }}><MathField id="quiz" kind="number" label="Your answer" size={34} color={t.lcdInk} hint="Your answer" /></View>;
}

function Quiz({ k, onStop }: { k: Trick; onStop: () => void }) {
  const t = useTheme(), [typed] = useTexts(['quiz']);
  const [q, setQ] = useState(() => k.deal(Math.random)), [streak, setStreak] = useState(0), [miss, setMiss] = useState<string | null>(null), [took, setTook] = useState<number | null>(null);
  const since = useRef(Date.now()), box = useRef<React.ComponentRef<typeof View>>(null);
  const next = () => { setQ((old) => { let a = old; for (let i = 0; i < 9 && a.join() === old.join(); i++) a = k.deal(Math.random); return a; }); setMiss(null); setRow('quiz', []); focusField('quiz', 'number'); since.current = Date.now(); };
  useEffect(() => { setRow('quiz', []); focusField('quiz', 'number'); }, []);
  const check = () => { if (miss) { next(); return; } if (!typed) return; if (same(typed, k.truth(q))) { setTook((Date.now() - since.current) / 1000); setStreak(streak + 1); celebrate(box.current); next(); } else { setMiss(k.truth(q)); setStreak(0); bus.emit('oops', null); } };
  return (
    <Readout>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Label dim>{streak ? `${streak} in a row` : 'First one'}</Label><Label dim>{took ? `Last one: ${took.toFixed(1)}s` : ''}</Label></View>
      <View ref={box} collapsable={false}><Text testID="question" adjustsFontSizeToFit numberOfLines={2} style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 38 * t.font.scale }}>{k.ask(q)}</Text></View>
      <AnswerBox onEnter={check} />
      {miss && <Label bold size={18}>{`It’s ${miss}`}</Label>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Button title={miss ? 'Next one' : 'Check'} onPress={check} /><Button quiet title="Show me how" onPress={() => { openTrick(k.id, q); onStop(); }} /><Button quiet title="Stop" onPress={onStop} /></View>
    </Readout>
  );
}

const MIX = TRICKS.filter((k) => k.quiz !== false && ['multiply', 'squares', 'add', 'percent', 'jee', 'divide'].includes(k.group));
function Sprint() {
  const t = useTheme(), [typed] = useTexts(['quiz']), best = useStore(trickStore, (s) => s.best);
  const [left, setLeft] = useState<number | null>(null), [score, setScore] = useState(0), [missed, setMissed] = useState<{ k: Trick; a: number[] }[]>([]);
  const deal = (not?: string) => { let k = MIX[Math.floor(Math.random() * MIX.length)]; while (k.id === not) k = MIX[Math.floor(Math.random() * MIX.length)]; return { k, a: k.deal(Math.random) }; };
  const [q, setQ] = useState(() => deal()), box = useRef<React.ComponentRef<typeof View>>(null), running = left !== null && left > 0;
  useEffect(() => { if (left === null || left <= 0) return; const tick = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(tick); }, [left]);
  useEffect(() => { if (left !== 0) return; blur(); if (score > trickStore.get().best) trickStore.set({ best: score }); celebrate(box.current); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);
  const next = () => { setQ(deal(q.k.id)); setRow('quiz', []); focusField('quiz', 'number'); };
  const go = () => { setScore(0); setMissed([]); setLeft(60); next(); };
  const check = () => { if (!running || !typed) return; if (same(typed, q.k.truth(q.a))) { setScore(score + 1); celebrate(box.current); } else { setMissed([...missed, q]); bus.emit('oops', null); } next(); };
  return (
    <>
      <Readout>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Label bold size={20}>{left === null ? '60' : String(left)}</Label><Label bold size={20}>{`${score} right`}</Label></View>
        <View ref={box} collapsable={false}>{running ? <Text testID="question" adjustsFontSizeToFit numberOfLines={2} style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 36 * t.font.scale }}>{q.k.ask(q.a)}</Text> : <Label size={17}>{left === 0 ? (score >= best && score ? `${score}. That’s your best yet.` : `Time. You got ${score}.`) : 'As many as you can in a minute, from every kind of trick here. Skipping is free.'}</Label>}</View>
        {running && <AnswerBox onEnter={check} />}
        <View style={{ flexDirection: 'row', gap: 8 }}>{running ? <><Button title="Check" onPress={check} /><Button quiet title="Skip" onPress={() => { setMissed([...missed, q]); next(); }} /></> : <Button title={left === 0 ? 'Go again' : 'Start'} onPress={go} />}</View>
      </Readout>
      {left === 0 && missed.length > 0 && <Panel><Label bold>Learn these before the next one</Label>{missed.slice(0, 12).map((m, i) => <Pressable key={i} accessibilityRole="button" onPress={() => openTrick(m.k.id, m.a)} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.line }}><Label>{`${m.k.ask(m.a)} = ${m.k.truth(m.a)}`}</Label><Label dim size={14}>{m.k.name}</Label></Pressable>)}</Panel>}
    </>
  );
}
