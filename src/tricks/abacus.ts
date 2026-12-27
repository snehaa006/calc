/**
 * How beads move. The rules are the ones taught with a Japanese soroban: use the beads if they are
 * there, else a little friend (what makes 5), else a big friend (what makes 10).
 * Addition gives back the friend and then carries; subtraction borrows first.
 */
export type Rod = { h: number; e: number }; // heaven beads (5 each) and earth beads (1 each) touching the bar
export type Kind = 'soroban' | 'suanpan';
export const BEADS: Record<Kind, { h: number; e: number }> = { soroban: { h: 1, e: 4 }, suanpan: { h: 2, e: 5 } };
export const RODS = 7;

export const valueOf = (rods: Rod[]) => rods.reduce((t, r, i) => t + (r.h * 5 + r.e) * 10 ** (rods.length - 1 - i), 0);
export const setTo = (n: number, count = RODS): Rod[] => String(Math.max(0, Math.trunc(n)) % 10 ** count).padStart(count, '0').split('').map((c) => ({ h: +c >= 5 ? 1 : 0, e: +c % 5 }));

/** Tapping a bead slides it, and everything between it and the bar, in or out. */
export function tapBead(rods: Rod[], rod: number, part: 'h' | 'e', index: number): Rod[] {
  return rods.map((r, i) => { if (i !== rod) return r; const on = r[part]; return { ...r, [part]: index < on ? index : index + 1 }; });
}

export type Move = { say: string; rods: Rod[]; rod: number; friend?: 'five' | 'ten' };
const PLACE = ['ones', 'tens', 'hundreds', 'thousands', 'ten-thousands', 'hundred-thousands', 'millions'];
const beads = (n: number) => `${n} lower bead${n === 1 ? '' : 's'}`;
const up = (d: number) => [d >= 5 ? 'the top bead down' : '', d % 5 ? `${beads(d % 5)} up` : ''].filter(Boolean).join(' and ');
const off = (d: number) => [d >= 5 ? 'the top bead' : '', d % 5 ? beads(d % 5) : ''].filter(Boolean).join(' and ');

function bump(rods: Rod[], i: number, dh: number, de: number): Rod[] { return rods.map((r, k) => (k === i ? { h: r.h + dh, e: r.e + de } : r)); }

function addDigit(rods: Rod[], i: number, d: number, out: Move[], why = ''): Rod[] {
  if (!d) return rods;
  if (i < 0) throw new Error('No rods left');
  const r = rods[i], where = `On the ${PLACE[rods.length - 1 - i]} rod`, h = d >= 5 ? 1 : 0, e = d % 5;
  if (r.h + h <= 1 && r.e + e <= 4) { const next = bump(rods, i, h, e); out.push({ say: `${why}${where}, add ${d}: push ${up(d)}.`, rods: next, rod: i }); return next; }
  if (d < 5 && !r.h && r.e >= 5 - d) { const next = bump(rods, i, 1, -(5 - d)); out.push({ say: `${why}${where} there’s no room for ${d}. Little friend: ${d} and ${5 - d} make 5. Bring down the 5, take off ${5 - d}.`, rods: next, rod: i, friend: 'five' }); return next; }
  const c = 10 - d, note = `${why}${where} there’s no room for ${d}. Big friend: ${d} and ${c} make 10. `;
  const less = subDigit(rods, i, c, out, note);
  return addDigit(less, i - 1, 1, out, 'Now carry the 10. ');
}

function subDigit(rods: Rod[], i: number, d: number, out: Move[], why = ''): Rod[] {
  if (!d) return rods;
  if (i < 0) throw new Error('Below zero');
  const r = rods[i], where = `On the ${PLACE[rods.length - 1 - i]} rod`, h = d >= 5 ? 1 : 0, e = d % 5, lead = why.includes('friend') ? `${why}Take off ${d}` : `${why}${where}, take off ${d}`;
  if (r.h >= h && r.e >= e) { const next = bump(rods, i, -h, -e); out.push({ say: `${lead}: clear ${off(d)}.`, rods: next, rod: i, friend: why.includes('Big') ? 'ten' : undefined }); return next; }
  if (d < 5 && r.h && r.e + (5 - d) <= 4) { const next = bump(rods, i, -1, 5 - d); out.push({ say: `${lead}. Not enough lower beads, so use its little friend: clear the 5, put back ${5 - d}.`, rods: next, rod: i, friend: 'five' }); return next; }
  const c = 10 - d, borrowed = subDigit(rods, i - 1, 1, out, `${where} there isn’t ${d} to take. Borrow 10 first. `);
  return addDigit(borrowed, i, c, out, `Then give back the big friend: 10 − ${d} = ${c}. `);
}

const split = (n: number) => String(n).split('').map((c, i, a) => ({ d: +c, place: a.length - 1 - i })).filter((x) => x.d);

/** Every bead movement for a + b, a − b or a × b, working from the left as abacus users do. */
export function moves(a: number, op: '+' | '−' | '×', b: number, count = RODS): Move[] {
  const out: Move[] = [];
  if (op === '×') {
    let rods = setTo(0, count);
    out.push({ say: `Clear the abacus. We’ll add up small products as we go.`, rods, rod: -1 });
    for (const x of split(a)) for (const y of split(b)) {
      const p = x.d * y.d, at = x.place + y.place;
      const note = `${x.d}${'0'.repeat(x.place)} × ${y.d}${'0'.repeat(y.place)} = ${p}${'0'.repeat(at)}. `;
      let first = true;
      for (const z of split(p)) { rods = addDigit(rods, count - 1 - at - z.place, z.d, out, first ? note : ''); first = false; }
    }
    return out;
  }
  let rods = setTo(a, count);
  out.push({ say: `Set ${a}.`, rods, rod: -1 });
  for (const x of split(b)) rods = (op === '+' ? addDigit : subDigit)(rods, count - 1 - x.place, x.d, out);
  return out;
}

export type Task = { from: number; op: '+' | '−'; by: number; ask: string; hint: string } | { from: 0; op: 'set'; by: number; ask: string; hint: string };
export type Lesson = { id: string; name: string; intro: string; tasks: Task[] };
const set = (n: number, hint: string): Task => ({ from: 0, op: 'set', by: n, ask: `Show ${n.toLocaleString('en-US')}`, hint });
const add = (a: number, b: number, hint: string): Task => ({ from: a, op: '+', by: b, ask: `${a} + ${b}`, hint });
const sub = (a: number, b: number, hint: string): Task => ({ from: a, op: '−', by: b, ask: `${a} − ${b}`, hint });

export const LESSONS: Lesson[] = [
  { id: 'beads', name: 'Meet the beads', intro: 'Each rod is one digit. The right-hand rod is ones, then tens, then hundreds. A bead counts only when it touches the bar. Lower beads are worth 1, the top bead is worth 5. Push lower beads up with your thumb. Use your index finger for everything else.', tasks: [set(3, 'Push three lower beads up on the right-hand rod. Tapping the third one brings all three.'), set(5, 'Bring the top bead down to the bar.'), set(8, '8 is 5 and 3.'), set(42, 'Four on the tens rod, two on the ones.'), set(706, 'Leave the tens rod empty. That’s your zero.')] },
  { id: 'direct', name: 'Add with the beads you have', intro: 'If there are beads free, just push them. Work from left to right, the way you read. Never rub out and start again: the answer builds itself.', tasks: [add(2, 2, 'Two more lower beads.'), add(1, 7, '7 is the top bead and two lower ones, in one pinch.'), add(21, 53, 'Tens first: 2 + 5. Then ones: 1 + 3.'), add(112, 627, 'Three rods, left to right.')] },
  { id: 'little', name: 'Little friends make 5', intro: 'Sometimes there aren’t enough lower beads left. Then use the top one: 1 and 4 are friends, 2 and 3 are friends, because each pair makes 5. To add 3, add 5 and take off 2.', tasks: [add(4, 1, 'Add 5, take off 4.'), add(3, 3, 'Add 5, take off 2.'), add(4, 3, 'Add 5, take off 2.'), add(24, 32, 'Tens: 2 + 3 needs a little friend. So does 4 + 2.')] },
  { id: 'big', name: 'Big friends make 10', intro: 'When a rod is full, spill into the next one. 1 and 9 are friends, 2 and 8, 3 and 7, 4 and 6, 5 and 5. To add 8, take off 2 and push one bead up on the rod to the left.', tasks: [add(9, 1, 'Take off 9, carry one to the tens.'), add(4, 8, 'Take off 2, carry one.'), add(7, 9, 'Take off 1, carry one.'), add(38, 24, 'Tens first, then 8 + 4: take off 6, carry one.')] },
  { id: 'both', name: 'Both friends at once', intro: 'The tricky four: adding 6, 7, 8 or 9 when the 5 is already down. You want to take off 3, say, but there aren’t 3 lower beads. So take off the 5 and put back 2. A friend of a friend.', tasks: [add(5, 7, 'To take off 3 from 5: clear the top bead, put back 2. Then carry.'), add(6, 6, 'Take off 4: clear the 5, put back 1. Carry.'), add(7, 6, 'Take off 4 again, then carry.'), add(56, 78, 'Same idea twice, left to right.')] },
  { id: 'minus', name: 'Taking away', intro: 'Everything runs backwards. If the beads are there, take them off. If not, clear the 5 and put back its little friend. If the rod is too low, borrow from the left first, then add the big friend.', tasks: [sub(8, 3, 'They’re all there.'), sub(6, 3, 'Clear the 5, put back 2.'), sub(12, 3, 'Borrow the ten, add 7.'), sub(503, 278, 'Hundreds first. Borrow when you have to.')] },
  { id: 'speed', name: 'Real sums', intro: 'No new rules left. From here it’s practice. Try to see the beads move before your fingers do: that’s how people end up doing it with no abacus at all.', tasks: [add(78, 64, 'Left to right.'), add(245, 379, 'Three rods, two carries.'), sub(1000, 638, 'The borrow travels a long way.'), add(4678, 2859, 'You can do this now.')] },
];
export const goal = (t: Task) => (t.op === 'set' ? t.by : t.op === '+' ? t.from + t.by : t.from - t.by);
