import { describe, expect, test } from 'vitest';
import { example, find, shelf } from '../src/tricks/find';
import { TRICKS, problem, trickById } from '../src/tricks/library';
import { GROUPS } from '../src/tricks/types';
import { LESSONS, Rod, goal, moves, setTo, tapBead, valueOf } from '../src/tricks/abacus';
import { suggest } from '../src/tricks/suggest';

const stream = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const numberIn = (s: string) => Number(s.replace(/[^\d.−-]/g, '').replace('−', '-'));

describe('every trick', () => {
  test('has a name, a home and unique id', () => { expect(new Set(TRICKS.map((t) => t.id)).size).toBe(TRICKS.length); for (const g of GROUPS) expect(TRICKS.some((t) => t.group === g.id), g.id).toBe(true); expect(TRICKS.length).toBeGreaterThan(45); });
  for (const t of TRICKS) test(`${t.name} agrees with ordinary arithmetic`, () => {
    const r = stream(99); expect(problem(t, t.start), 'the example it opens with').toBeNull();
    for (let i = 0; i < 700; i++) {
      // Numbers it would deal itself, then anything at all that it accepts.
      let a = t.deal(r);
      if (i % 2) { const wild = t.inputs.map((x) => { const top = Math.min(x.max, x.min + 10 ** (1 + Math.floor(r() * 5))); return Math.floor(x.min + r() * (top - x.min + 1)); }); if (!problem(t, wild)) a = wild; } else expect(problem(t, a), `${t.id} dealt ${a}`).toBeNull();
      const w = t.work(a), say = `${t.id}(${a})`;
      expect(w.steps.length, say).toBeGreaterThan(0); for (const s of w.steps) { expect(s.say.length, say).toBeGreaterThan(2); expect(`${s.say} ${s.show ?? ''}`, say).not.toMatch(/NaN|undefined|Infinity/); }
      if (t.estimate) { const real = t.estimate.real(a), got = numberIn(w.answer); expect(Math.abs(got - real) / Math.abs(real), `${say} gave ${w.answer}, really ${real}`).toBeLessThanOrEqual(t.estimate.within); }
      else expect(w.answer, say).toBe(t.truth(a));
    }
  });
  test('the working ends on the answer', () => {
    const r = stream(5), digitsOf = (s: string) => s.replace(/[^\d]/g, '');
    for (const id of ['cross', 'sticks', 'eleven', 'trachtenberg', 'lattice', 'duplex', 'near', 'nines', 'pair10', 'sq5', 'sq50', 'leftadd', 'peasant', 'bones', 'genaille', 'leftright', 'gauss', 'five']) { const t = trickById(id)!; for (let i = 0; i < 60; i++) { const a = t.deal(r), w = t.work(a), last = w.steps[w.steps.length - 1].show!; expect(digitsOf(last), `${id}(${a})`).toBe(digitsOf(w.answer)); } }
  });
  test('refuses what it cannot do', () => {
    const no = (id: string, ...a: number[]) => expect(problem(trickById(id)!, a), `${id}(${a})`).toBeTruthy();
    no('near', 97, 40); no('pair10', 43, 48); no('nines', 1234, 999); no('sq5', 84); no('cbrt', 1001); no('sqrt', 7000); no('middle', 4, 7); no('trig', 50); no('doomsday', 30, 2, 2024); no('doomsday', 1, 1, 1700); no('m1089', 555); no('kaprekar', 1111); no('logs', 22); no('cross', NaN, 4); no('cross', 1.5, 4);
    expect(problem(trickById('doomsday')!, [29, 2, 2024])).toBeNull();
  });
  test('knows the famous ones', () => {
    const w = (id: string, ...a: number[]) => trickById(id)!.work(a).answer;
    expect(w('doomsday', 15, 8, 1947)).toBe('Friday'); expect(w('doomsday', 1, 1, 2000)).toBe('Saturday'); expect(w('unit', 7, 123)).toBe('3'); expect(w('zeros', 100)).toBe('24'); expect(w('cbrt', 19683)).toBe('27'); expect(w('fifth', 147008443)).toBe('43'); expect(w('gauss', 1, 100)).toBe('5,050'); expect(w('successive', 20, -20)).toBe('−4%'); expect(w('logs', 72)).toBe('≈ 1.857'); expect(w('castout', 482, 357, 172074)).toBe('It passes both tests'); expect(w('castout', 482, 357, 172174)).toBe('It’s wrong');
  });
});

describe('abacus', () => {
  const legal = (rods: Rod[]) => rods.every((r) => r.h >= 0 && r.h <= 1 && r.e >= 0 && r.e <= 4);
  test('sets and reads numbers', () => { for (const n of [0, 1, 5, 9, 42, 706, 9999999]) expect(valueOf(setTo(n))).toBe(n); });
  test('every sum up to 99 lands right using only beads that exist', () => { for (let a = 0; a < 100; a++) for (let b = 0; b < 100; b++) { const m = moves(a, '+', b); expect(valueOf(m[m.length - 1].rods), `${a}+${b}`).toBe(a + b); expect(m.every((x) => legal(x.rods))).toBe(true); if (a >= b) { const s = moves(a, '−', b); expect(valueOf(s[s.length - 1].rods), `${a}−${b}`).toBe(a - b); expect(s.every((x) => legal(x.rods))).toBe(true); } } });
  test('bigger sums and products too', () => { const r = stream(3); for (let i = 0; i < 1500; i++) { const a = Math.floor(r() * 4e6), b = Math.floor(r() * 4e6), hi = Math.max(a, b), lo = Math.min(a, b); expect(valueOf(moves(a, '+', b).at(-1)!.rods)).toBe(a + b); expect(valueOf(moves(hi, '−', lo).at(-1)!.rods)).toBe(hi - lo); const x = Math.floor(r() * 2999), y = Math.floor(r() * 2999); const m = moves(x, '×', y); expect(valueOf(m.at(-1)!.rods), `${x}×${y}`).toBe(x * y); expect(m.every((q) => legal(q.rods))).toBe(true); } });
  test('uses the friends it teaches', () => { const say = (a: number, op: '+' | '−', b: number) => moves(a, op, b).map((m) => m.say).join(' '); expect(say(4, '+', 3)).toMatch(/Little friend: 3 and 2 make 5/); expect(say(4, '+', 8)).toMatch(/Big friend: 8 and 2 make 10.*carry/s); expect(say(12, '−', 3)).toMatch(/Borrow 10 first/); expect(say(5, '+', 7)).toMatch(/Big friend.*little friend/s); });
  test('tapping a bead takes its neighbours along', () => { let r = setTo(0); r = tapBead(r, 6, 'e', 2); expect(valueOf(r)).toBe(3); r = tapBead(r, 6, 'e', 0); expect(valueOf(r)).toBe(0); r = tapBead(r, 5, 'h', 0); expect(valueOf(r)).toBe(50); r = tapBead(r, 5, 'h', 0); expect(valueOf(r)).toBe(0); });
  test('lessons can all be finished', () => { for (const l of LESSONS) for (const t of l.tasks) { expect(goal(t), t.ask).toBeGreaterThanOrEqual(0); if (t.op !== 'set') expect(valueOf(moves(t.from, t.op, t.by).at(-1)!.rods)).toBe(goal(t)); } });
});

test('suggests a fitting trick for what was just worked out', () => {
  const s = (q: string) => suggest(q, 'deg').map((t) => t.id);
  expect(s('97×94')[0]).toBe('near'); expect(s('43×47')[0]).toBe('pair10'); expect(s('72×11')[0]).toBe('eleven'); expect(s('637×999')[0]).toBe('nines'); expect(s('85^(2)')[0]).toBe('sq5'); expect(s('47^(2)')[0]).toBe('sq50'); expect(s('48×25')[0]).toBe('five'); expect(s('13×17')[0]).toBe('pair10'); expect(s('13×18')[0]).toBe('teens'); expect(s('47×53')[0]).toBe('middle'); expect(s('48×52')[0]).toBe('middle'); expect(s('21×13')).toContain('sticks'); expect(s('47×86')[0]).toBe('cross');
  expect(s('267+398')[0]).toBe('round'); expect(s('4678+2859')[0]).toBe('leftadd'); expect(s('1000−638')[0]).toBe('from1000'); expect(s('503−278')[0]).toBe('countup'); expect(s('342÷5')[0]).toBe('div5'); expect(s('2132÷9')[0]).toBe('div9'); expect(s('8%×50')[0]).toBe('pswap'); expect(s('sqrt(7056)')[0]).toBe('sqrt'); expect(s('sqrt(70)')[0]).toBe('sqrtapprox'); expect(s('7^(123)')[0]).toBe('unit'); expect(s('1.02^(5)')[0]).toBe('smallx'); expect(s('sin(60)')[0]).toBe('trig'); expect(suggest('sin(60)', 'rad')).toEqual([]); expect(s('100!')[0]).toBe('zeros'); expect(s('((342)/(5))')[0]).toBe('div5');
  for (const q of ['2+3×4', 'x^(2)', 'π', '5', '', '1÷0', '0.1+0.2', 'x+1=2']) expect(suggest(q, 'deg').every((t) => !problem(trickById(t.id)!, t.args)), q).toBe(true); expect(s('x^(2)')).toEqual([]);
});
describe('finding a trick', () => {
  const ids = (q: string) => find(q)!.tricks.map((x) => x.id), top = (q: string) => ids(q)[0];
  test('by subject, by nickname, by slip of the finger', () => {
    const all = TRICKS.filter((k) => k.group === 'multiply').map((k) => k.id); expect(ids('multiply').slice(0, all.length).sort()).toEqual([...all].sort()); expect(ids('multiplication tricks').length).toBeGreaterThanOrEqual(all.length); expect(ids('multipy').length).toBeGreaterThan(10);
    expect(ids('percent')).toContain('pbuild'); expect(ids('subtract')).toContain('from1000'); expect(ids('jee').length).toBeGreaterThanOrEqual(TRICKS.filter((k) => k.group === 'jee').length);
    expect(top('japanese')).toBe('sticks'); expect(top('birthday')).toBe('doomsday'); expect(top('gcd')).toBe('hcf'); expect(top('sin')).toBe('trig'); expect(top('cube root')).toBe('cbrt'); expect(top('6174')).toBe('kaprekar'); expect(ids('vedic')).toEqual(expect.arrayContaining(['cross', 'near'])); expect(top('how do i square a number')).toMatch(/^sq|duplex/);
    expect(find('abacus')!.places).toEqual(['abacus']); expect(find('sprint')!.places).toEqual(['sprint']);
  });
  test('by the sum itself, with those numbers ready', () => {
    for (const q of ['47 × 53', '47x53', '47*53', '47 x 53 =']) { const f = find(q)!; expect(f.sum, q).toBe('47 × 53'); expect(f.tricks[0].id).toBe('middle'); expect(f.tricks.length).toBeGreaterThan(2); }
    expect(top('√7056')).toBe('sqrt'); expect(find('8% of 50')!.tricks[0]).toEqual({ id: 'pswap', args: [8, 50] }); expect(top('1000-347')).toBe('from1000'); expect(example('near', [96, 93])).toContain('96');
  });
  test('nothing in, nothing out; nonsense says so', () => { expect(find('   ')).toBeNull(); expect(find('qwertyuiop')).toEqual({ sum: null, tricks: [], places: [] }); expect(find('+++')).not.toBeNull(); expect(find('((((')).not.toBeNull(); expect(find('the')!.tricks).toEqual([]); });
  test('every trick is on a shelf, once, and can be found by its own name', () => {
    for (const g of [...GROUPS.map((x) => x.id), 'all'] as const) { const on = shelf(g).flatMap((s) => s.ids); expect(new Set(on).size).toBe(on.length); expect(on.length).toBe(g === 'all' ? TRICKS.length : TRICKS.filter((k) => k.group === g).length); expect(shelf(g)[0].ids.length).toBeGreaterThan(0); }
    for (const k of TRICKS) { expect(ids(k.name).slice(0, 4), k.name).toContain(k.id); expect(example(k.id).length).toBeGreaterThan(0); }
  });
});
