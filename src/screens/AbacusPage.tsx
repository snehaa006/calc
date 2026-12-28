import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, Choices, ErrorText, Label, Panel, Readout } from '../components/ui';
import { NumberBox } from './StatsScreen';
import { Abacus } from '../tricks/Abacus';
import { LESSONS, Rod, goal, moves, setTo, tapBead, valueOf } from '../tricks/abacus';
import { Mode, trickStore } from '../state/tricks';
import { useStore } from '../state/store';
import { blur, focusField, setRow, useEnter, useTexts } from '../state/fields';
import { readNumber, useNumbers } from '../state/numbers';
import { MathField } from '../math/MathField';
import { formatNumber } from '../engine/format';
import { bus } from '../fx/bus';
import { cheer, tick } from '../fx/tick';
import { chaosNow } from '../state/look';
import { InkContext, useTheme } from '../look/theme';
import { mix } from '../look/color';

const MODES: { id: Mode; name: string }[] = [{ id: 'learn', name: 'Learn' }, { id: 'watch', name: 'Watch a sum' }, { id: 'play', name: 'Free play' }, { id: 'flash', name: 'Flash numbers' }];
const show = (n: number) => formatNumber(n, 14);

/** Fireworks from wherever `node` is on screen. */
export function celebrate(node: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => void } | null) {
  cheer(); bus.emit('answer', { x: 0, y: 0 });
  if (chaosNow() === 'calm') return;
  node?.measureInWindow((x, y, w, h) => bus.emit('burst', { kind: ['explode', 'chorus', 'fountain', 'halo', 'orbit'][Math.floor(Math.random() * 5)], x: x + w / 2, y: y + h / 2, w: 80, label: '✓', color: '#1C8A57', seed: Math.floor(Math.random() * 1e9) }));
}

export function AbacusPage({ w }: { w: number }) {
  const mode = useStore(trickStore, (s) => s.mode);
  return (
    <>
      <View style={{ marginHorizontal: -10 }}><Choices label="Abacus" options={MODES} value={mode} onChange={(m) => { blur(); trickStore.set({ mode: m }); }} /></View>
      {mode === 'learn' ? <Learn w={w} /> : mode === 'watch' ? <Watch w={w} /> : mode === 'play' ? <Play w={w} /> : <Flash />}
    </>
  );
}

function Learn({ w }: { w: number }) {
  const t = useTheme();
  const { lesson: id, lessons: done } = useStore(trickStore, (s) => s);
  const lesson = LESSONS.find((l) => l.id === id) ?? LESSONS[0];
  const [n, setN] = useState(0), [hint, setHint] = useState(false), [demo, setDemo] = useState<number | null>(null);
  const task = lesson.tasks[Math.min(n, lesson.tasks.length - 1)], target = goal(task);
  const [rods, setRods] = useState<Rod[]>(() => setTo(task.from));
  const box = useRef<React.ComponentRef<typeof View>>(null), solved = valueOf(rods) === target;
  const plan = useMemo(() => (task.op === 'set' ? [{ say: task.hint, rods: setTo(task.by), rod: -1 }] : moves(task.from, task.op, task.by)), [task]);
  const start = (k: number) => { const q = lesson.tasks[k]; setN(k); setHint(false); setDemo(null); setRods(setTo(q.from)); };
  useEffect(() => { start(0); /* a new lesson begins at its first task */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    if (demo === null) return;
    setRods(plan[demo].rods);
    if (demo >= plan.length - 1) return;
    const next = setTimeout(() => setDemo(demo + 1), 2600);
    return () => clearTimeout(next);
  }, [demo, plan]);
  const last = n === lesson.tasks.length - 1, at = LESSONS.indexOf(lesson), following = LESSONS[at + 1];
  const finish = () => { if (!last) { start(n + 1); return; } trickStore.set((s) => ({ lessons: s.lessons.includes(id) ? s.lessons : [...s.lessons, id], lesson: following?.id ?? id })); if (!following) start(0); };
  const tap = (rod: number, part: 'h' | 'e', index: number) => { setDemo(null); const next = tapBead(rods, rod, part, index); setRods(next); if (valueOf(next) === target) celebrate(box.current); };
  return (
    <>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {LESSONS.map((l, i) => { const on = l.id === lesson.id, past = done.includes(l.id), c = on ? t.keys.on : past ? t.keys.op : t.keys.fn; return <Pressable key={l.id} testID={`lesson-${i + 1}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`Lesson ${i + 1}, ${l.name}${past ? ', done' : ''}`} hitSlop={4} onPress={() => { tick(); trickStore.set({ lesson: l.id }); }} style={{ width: 40, height: 40, borderRadius: t.shape === 'pixel' || t.shape === 'comic' ? 4 : 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.face, borderWidth: t.shape === 'chalk' ? 1.5 : 0, borderColor: c.ink }}><Text style={{ color: c.ink, fontFamily: t.font.bold, fontSize: 16 * t.font.scale }}>{past && !on ? '✓' : i + 1}</Text></Pressable>; })}
      </View>
      <Panel style={{ gap: 4 }}><Label bold size={17}>{lesson.name}</Label><Label size={15}>{lesson.intro}</Label></Panel>
      <Readout style={{ paddingHorizontal: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text testID="task" style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 28 * t.font.scale }}>{task.ask}</Text>
          <Label dim size={14}>{`${n + 1} of ${lesson.tasks.length}`}</Label>
        </View>
        <View ref={box} collapsable={false}><Abacus w={w - 20} rods={rods} hot={demo !== null ? plan[demo].rod : -1} onTap={tap} /></View>
        <View style={{ minHeight: 46, justifyContent: 'center' }}>
          {demo !== null ? <Label size={15}>{plan[demo].say}</Label> : solved ? <Label bold size={17}>{last ? (following ? 'Lesson done.' : 'You can use an abacus.') : 'That’s it.'}</Label> : hint ? <Label size={15}>{task.hint}</Label> : <Label dim size={15}>{task.op === 'set' ? 'Tap the beads.' : `${task.from} is already on the abacus. Move the beads to make the answer.`}</Label>}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {solved && (demo === null || demo === plan.length - 1) ? <Button title={last ? (following ? `Next: ${following.name}` : 'Start this one again') : 'Next'} onPress={finish} />
            : <><Button quiet title="Hint" onPress={() => { setDemo(null); setHint(true); }} /><Button quiet title="Show me" onPress={() => { setRods(setTo(task.from)); setDemo(0); }} /><Button quiet title="Reset" onPress={() => start(n)} /></>}
        </View>
      </Readout>
    </>
  );
}

const OPS = [{ id: '+', name: 'Add' }, { id: '−', name: 'Subtract' }, { id: '×', name: 'Multiply' }] as const;
function Watch({ w }: { w: number }) {
  const [op, setOp] = useState<'+' | '−' | '×'>('+'), [i, setI] = useState(0), [on, setOn] = useState(false);
  const [a, b] = useNumbers({ aa: 78, ab: 64 });
  const ok = [a, b].every((x) => Number.isInteger(x) && x >= 0), answer = op === '+' ? a + b : op === '−' ? a - b : a * b;
  const wrong = !ok ? 'Use whole numbers' : answer < 0 ? 'Put the bigger number first' : a > 9999999 || answer > 9999999 ? 'This abacus has seven rods, so the answer has to stay under 10,000,000' : '';
  const plan = useMemo(() => (wrong ? null : moves(a, op, b)), [a, b, op, wrong]);
  useEffect(() => { setI(0); setOn(false); }, [plan]);
  useEffect(() => { if (!on || !plan) return; if (i >= plan.length - 1) { setOn(false); return; } const next = setTimeout(() => setI(i + 1), 2300); return () => clearTimeout(next); }, [on, i, plan]);
  const m = plan?.[Math.min(i, plan.length - 1)];
  return (
    <>
      <Panel>
        <View style={{ marginHorizontal: -14 }}><Choices label="Sum" options={[...OPS]} value={op} onChange={setOp} /></View>
        <View style={{ flexDirection: 'row', gap: 12 }}><NumberBox id="aa" name="First number" hint="78" next="ab" /><NumberBox id="ab" name="Second number" hint="64" /></View>
      </Panel>
      {wrong ? <ErrorText>{wrong}</ErrorText> : null}
      {plan && m && (
        <Readout style={{ paddingHorizontal: 10 }}>
          <Abacus w={w - 20} rods={m.rods} hot={m.rod} />
          <View style={{ minHeight: 88 }}><Label size={16}>{m.say}</Label>{i === plan.length - 1 && <Label bold size={19}>{`${show(a)} ${op} ${show(b)} = ${show(answer)}`}</Label>}</View>
          <Controls i={i} n={plan.length} on={on} setI={(k) => { setOn(false); setI(k); }} play={() => { if (i >= plan.length - 1) setI(0); setOn(!on); }} />
        </Readout>
      )}
    </>
  );
}

export function Controls({ i, n, on, setI, play }: { i: number; n: number; on: boolean; setI: (i: number) => void; play: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Button quiet title="Back" onPress={() => setI(Math.max(0, i - 1))} /><Button title={on ? 'Pause' : i >= n - 1 ? 'Replay' : 'Play'} onPress={play} /><Button quiet title="Next" onPress={() => setI(Math.min(n - 1, i + 1))} />
      <Label dim size={14} style={{ marginLeft: 'auto' }}>{`${i + 1} of ${n}`}</Label>
    </View>
  );
}

function Play({ w }: { w: number }) {
  const t = useTheme(), kind = useStore(trickStore, (s) => s.abacus);
  const [rods, setRods] = useState<Rod[]>(() => setTo(0)), [numbers, setNumbers] = useState(true);
  return (
    <>
      <View style={{ marginHorizontal: -10 }}><Choices label="Kind of abacus" options={[{ id: 'soroban', name: 'Japanese soroban' }, { id: 'suanpan', name: 'Chinese suanpan' }]} value={kind} onChange={(abacus) => { trickStore.set({ abacus }); setRods(setTo(0)); }} /></View>
      <Readout style={{ paddingHorizontal: 10 }}>
        <Text testID="abacus-value" style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 32 * t.font.scale, textAlign: 'right' }}>{numbers ? show(valueOf(rods)) : '?'}</Text>
        <Abacus w={w - 20} kind={kind} rods={rods} numbers={numbers} onTap={(r, p, k) => setRods(tapBead(rods, r, p, k))} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Button quiet title="Clear" onPress={() => setRods(setTo(0))} /><Button quiet title={numbers ? 'Hide numbers' : 'Show numbers'} onPress={() => setNumbers(!numbers)} /><Button quiet title="Random number" onPress={() => { setNumbers(false); setRods(setTo(Math.floor(Math.random() * 10 ** (2 + Math.floor(Math.random() * 5))))); }} /></View>
        <Label dim size={14}>{kind === 'soroban' ? 'One bead worth 5 above the bar and four worth 1 below: just enough for each digit. “Random number” hides the value so you can practise reading.' : 'Two beads worth 5 and five worth 1. A rod can hold up to 15, which gives you somewhere to park a carry.'}</Label>
      </Readout>
    </>
  );
}

const PACE = [{ id: '1500', name: 'Slow' }, { id: '900', name: 'Steady' }, { id: '500', name: 'Fast' }, { id: '250', name: 'Champion' }] as const;
/** Flash anzan: numbers appear for a moment each, and you add them in your head. */
function Flash() {
  const t = useTheme(), best = useStore(trickStore, (s) => s.flashBest);
  const [len, setLen] = useState<'1' | '2' | '3'>('1'), [count, setCount] = useState<'3' | '5' | '10' | '15'>('5'), [pace, setPace] = useState<(typeof PACE)[number]['id']>('900');
  const [list, setList] = useState<number[]>([]), [at, setAt] = useState(-1), [stage, setStage] = useState<'ready' | 'run' | 'ask' | 'done'>('ready');
  const [typed] = useTexts(['flash']), box = useRef<React.ComponentRef<typeof View>>(null);
  const total = list.reduce((x, y) => x + y, 0), right = readNumber(typed) === total;
  const go = () => { blur(); const lo = 10 ** (Number(len) - 1); setList(Array.from({ length: Number(count) }, () => lo + Math.floor(Math.random() * (lo * 10 - lo)))); setRow('flash', []); setAt(-1); setStage('run'); };
  useEffect(() => {
    if (stage !== 'run') return;
    // Each number shows for most of its beat, then blinks off, so two the same still read as two.
    const next = setTimeout(() => { if (at >= list.length * 2 - 1) { setStage('ask'); focusField('flash', 'number'); } else setAt(at + 1); }, at < 0 ? 700 : Number(pace) * (at % 2 ? 0.25 : 0.75));
    return () => clearTimeout(next);
  }, [stage, at, list, pace]);
  const check = () => { if (stage !== 'ask' || !typed) return; blur(); setStage('done'); if (right) { celebrate(box.current); trickStore.set((s) => ({ flashBest: Math.max(s.flashBest, Math.round((Number(len) * Number(count) * 1000) / Number(pace))) })); } else bus.emit('oops', null); };
  useEnter('flash', check);
  return (
    <>
      {stage === 'ready' && <Panel>
        <Label size={15}>Numbers flash up one at a time. Add them in your head, no writing. In Japan this is a competition called flash anzan, and players picture an abacus while they do it.</Label>
        <Setting name="Digits"><Choices label="Digits" options={[{ id: '1', name: '1' }, { id: '2', name: '2' }, { id: '3', name: '3' }]} value={len} onChange={setLen} /></Setting>
        <Setting name="How many"><Choices label="How many" options={[{ id: '3', name: '3' }, { id: '5', name: '5' }, { id: '10', name: '10' }, { id: '15', name: '15' }]} value={count} onChange={setCount} /></Setting>
        <Setting name="Speed"><Choices label="Speed" options={[...PACE]} value={pace} onChange={setPace} /></Setting>
      </Panel>}
      <Readout>
        <View ref={box} collapsable={false} style={{ height: 150, alignItems: 'center', justifyContent: 'center' }}>
          {stage === 'run' ? <Text testID="flash-number" allowFontScaling={false} style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 96 * t.font.scale }}>{at < 0 || at % 2 ? '' : list[at / 2]}</Text>
            : stage === 'ask' ? <View style={{ width: '100%', gap: 8 }}><Label bold size={20}>What’s the total?</Label><InkContext.Provider value={{ ink: t.lcdInk, dim: t.lcdDim }}><View style={{ backgroundColor: mix(t.lcd, t.lcdInk, 0.09), borderRadius: 9, paddingHorizontal: 10 }}><MathField id="flash" kind="number" label="Total" size={32} color={t.lcdInk} /></View></InkContext.Provider></View>
              : stage === 'done' ? <View style={{ alignItems: 'center', gap: 4 }}><Label bold size={30}>{right ? 'Right' : `It was ${show(total)}`}</Label><Label dim style={{ textAlign: 'center' }}>{list.join(' + ')}</Label></View>
                : <Label dim style={{ textAlign: 'center' }}>Watch this space.</Label>}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>{stage === 'ask' ? <Button title="Check" onPress={check} /> : <Button title={stage === 'done' ? 'Again' : stage === 'run' ? 'Restart' : 'Start'} onPress={go} />}{stage !== 'ready' && <Button quiet title="Change speed" onPress={() => { blur(); setStage('ready'); }} />}</View>
        {best > 0 && <Label dim size={14}>{`Your best: ${best} digits a second`}</Label>}
        <Label dim size={14}>World record: fifteen 3-digit numbers in 1.61 seconds, by Rikako Miyamoto in Tokyo, February 2024 (Guinness). That’s 28 digits a second.</Label>
      </Readout>
    </>
  );
}
const Setting = ({ name, children }: { name: string; children: React.ReactNode }) => <View style={{ gap: 5 }}><Label dim size={14}>{name}</Label><View style={{ marginHorizontal: -14 }}>{children}</View></View>;
