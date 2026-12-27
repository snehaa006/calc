/**
 * Every hand method the app teaches. Each one works on whatever numbers it is given and explains
 * itself step by step; tests/tricks.test.ts checks them all against ordinary arithmetic.
 */
import type { Step, Trick } from './types';

type R = () => number;
const int = (r: R, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T,>(r: R, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
const s = (say: string, show?: string): Step => ({ say, show });
/** Digits from the left. */
export const digits = (n: number) => String(Math.abs(Math.trunc(n))).split('').map(Number);
const fmt = (n: number) => { const [w, f] = String(Math.abs(n)).split('.'); return (n < 0 ? '−' : '') + w.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f ? `.${f}` : ''); };
const pad = (n: number, k: number) => String(n).padStart(k, '0');
const tidy = (n: number) => Number(n.toPrecision(10));
const power = (n: number) => String(n).split('').map((c) => (c === '-' ? '⁻' : c === '.' ? '·' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c])).join('');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const PLACES = ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands', 'hundred thousands', 'millions'];
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

const times = (a: number[]) => `${fmt(a[0])} × ${fmt(a[1])}`;
const product = (a: number[]) => fmt(a[0] * a[1]);
const two = (label1: string, label2: string, max = 999): Trick['inputs'] => [{ label: label1, min: 1, max }, { label: label2, min: 1, max }];

/** Column totals of a × b from the right, with the digit pairs that feed each one. */
export function columns(a: number, b: number) {
  const A = digits(a).reverse(), B = digits(b).reverse(), out: { place: number; pairs: [number, number][]; sum: number; carryIn: number; total: number; digit: number; carry: number }[] = [];
  let carry = 0;
  for (let k = 0; k < A.length + B.length - 1; k++) {
    const pairs: [number, number][] = [];
    for (let i = Math.min(k, A.length - 1); i >= 0; i--) if (k - i < B.length) pairs.push([A[i], B[k - i]]);
    const sum = pairs.reduce((t, [x, y]) => t + x * y, 0), total = sum + carry;
    out.push({ place: k, pairs, sum, carryIn: carry, total, digit: total % 10, carry: Math.floor(total / 10) });
    carry = Math.floor(total / 10);
  }
  return out;
}
const carryNote = (c: { carryIn: number; sum: number; total: number; digit: number; carry: number }, last: boolean) =>
  `${c.carryIn ? `Add the ${c.carryIn} you carried: ${c.total}. ` : ''}${last || !c.carry ? `Write ${last ? c.total : c.digit}.` : `Write ${c.digit}, carry ${c.carry}.`}`;
const soFar = (cols: ReturnType<typeof columns>, k: number) => (k === cols.length - 1 ? String(cols[k].total) : String(cols[k].digit)) + cols.slice(0, k).reverse().map((c) => c.digit).join('');

const isSquare = (n: number) => Number.isInteger(Math.sqrt(n));
const icbrt = (n: number) => Math.round(Math.cbrt(n));
const root9 = (n: number) => (n === 0 ? 0 : ((n - 1) % 9) + 1);
const alt11 = (n: number) => { const d = digits(n).reverse(); return ((d.reduce((t, x, i) => t + (i % 2 ? -x : x), 0) % 11) + 11) % 11; };

const RULES: Record<number, { rule: string; f: (d: number, n: number, where: 'last' | 'mid' | 'lead') => number }> = {
  5: { rule: 'Half the neighbour, plus 5 if the digit is odd', f: (d, n) => (n >> 1) + (d % 2 ? 5 : 0) },
  6: { rule: 'The digit, plus half the neighbour, plus 5 if the digit is odd', f: (d, n) => d + (n >> 1) + (d % 2 ? 5 : 0) },
  7: { rule: 'Double the digit, plus half the neighbour, plus 5 if the digit is odd', f: (d, n) => 2 * d + (n >> 1) + (d % 2 ? 5 : 0) },
  8: { rule: 'First from 10, the rest from 9. Double it, add the neighbour. Finish with the front digit less 2', f: (d, n, w) => (w === 'last' ? (10 - d) * 2 : w === 'mid' ? (9 - d) * 2 + n : n - 2) },
  9: { rule: 'First from 10, the rest from 9. Add the neighbour. Finish with the front digit less 1', f: (d, n, w) => (w === 'last' ? 10 - d : w === 'mid' ? 9 - d + n : n - 1) },
  11: { rule: 'Add the neighbour', f: (d, n) => d + n },
  12: { rule: 'Double the digit and add the neighbour', f: (d, n) => 2 * d + n },
};

const MULTIPLY: Trick[] = [
  {
    id: 'sticks', name: 'Stick multiplication', group: 'multiply', from: 'Known online as the Japanese method, though nobody has traced where it really began', draw: 'sticks',
    hook: 'Multiply by drawing lines and counting where they cross.', inputs: two('First number', 'Second number'), start: [21, 13],
    work: ([a, b]) => { const cols = columns(a, b), n = cols.length; return { answer: product([a, b]), steps: [s(`Draw sticks for each digit of ${a}: ${digits(a).join(', a gap, ')}. A zero gets a dotted stick.`, String(a)), s(`Cross them with sticks for ${b}: ${digits(b).join(', a gap, ')}.`, `${a} × ${b}`), ...cols.map((c, k) => s(`Count the dots in the ${PLACES[k]} zone: ${c.sum}. ${carryNote(c, k === n - 1)}`, soFar(cols, k)))] }; },
    truth: product, ask: times, why: 'Each bundle of crossings is one digit times one digit. Bundles stacked in the same zone share a place value, so counting a zone is adding up its little products.',
    deal: (r) => [int(r, 1, 3) * 10 + int(r, 1, 4), int(r, 1, 3) * 10 + int(r, 1, 4)],
  },
  {
    id: 'cross', name: 'Vertically and crosswise', group: 'multiply', from: 'Urdhva Tiryagbhyam, from Tirthaji’s Vedic Mathematics (1965)', draw: 'cross',
    hook: 'Any two numbers, one line of working. The one to learn first for JEE.', inputs: two('First number', 'Second number', 9999), start: [47, 86],
    work: ([a, b]) => { const cols = columns(a, b), n = cols.length; return { answer: product([a, b]), steps: cols.map((c, k) => s(`${k === 0 ? 'Right-hand digits' : k === n - 1 ? 'Left-hand digits' : 'Cross over and add'}: ${c.pairs.map(([x, y]) => `${x}×${y}`).join(' + ')} = ${c.sum}. ${carryNote(c, k === n - 1)}`, soFar(cols, k))) }; },
    truth: product, ask: times, why: '(10a + b)(10c + d) = 100ac + 10(ad + bc) + bd. The cross in the middle collects both tens at once, so nothing needs a second line.',
    deal: (r) => [int(r, 12, 99), int(r, 12, 99)],
  },
  {
    id: 'near', name: 'Close to 100', group: 'multiply', from: 'Nikhilam sutra: all from 9 and the last from 10',
    hook: '97 × 94 in two seconds. Works near 10, 100 or 1000.', inputs: two('First number', 'Second number', 1200), start: [97, 94],
    check: ([a, b]) => { const B = baseOf(a, b); return Math.abs(a - B) <= B * 0.2 && Math.abs(b - B) <= B * 0.2 ? null : `Pick two numbers close to the same power of ten, like 97 and 94, or 1003 and 998`; },
    work: ([a, b]) => { const B = baseOf(a, b), x = a - B, y = b - B, left = a + y, right = x * y, k = String(B).length - 1; return { answer: product([a, b]), steps: [
      s(`Both are close to ${fmt(B)}. Write how far each one is from it.`, `${a} (${signed(x)})    ${b} (${signed(y)})`), s(`Add one gap across to the other number: ${a} ${y < 0 ? '−' : '+'} ${Math.abs(y)} = ${left}. Either way round gives the same.`, `${left} | …`), s(`Multiply the gaps: ${signed(x)} × ${signed(y)} = ${right < 0 ? `−${-right}` : right}. Give it ${plural(k, 'place')}.`, right >= 0 && right < B ? `${left} | ${pad(right, k)}` : `${left} | ${right < 0 ? `−${-right}` : right}`),
      right >= 0 && right < B ? s('Push the two parts together.', product([a, b])) : s(right < 0 ? `One gap was above and one below, so take it away: ${fmt(left * B)} − ${-right}.` : `The right part has spilled over, so carry it: ${fmt(left * B)} + ${right}.`, product([a, b])),
    ] }; },
    truth: product, ask: times, why: '(B + x)(B + y) = B(B + x + y) + xy. The left part is B + x + y, the right part is xy.',
    deal: (r) => (r() < 0.8 ? [int(r, 88, 99), int(r, 88, 99)] : [int(r, 101, 112), int(r, 101, 109)]),
  },
  {
    id: 'eleven', name: 'Times 11', group: 'multiply', from: 'Trachtenberg and many others', hook: 'Split the digits and drop their sum in the gap.', inputs: [{ label: 'Number', min: 10, max: 9999999 }], start: [72],
    work: ([n]) => { const d = digits(n).reverse(), steps = [s(`Write the last digit: ${d[0]}.`, String(d[0]))]; let c = 0, out = String(d[0]); for (let i = 1; i <= d.length; i++) { const x = d[i] ?? 0, t = x + d[i - 1] + c; if (i === d.length) { if (t) out = t + out; steps.push(s(c ? `Front digit ${d[i - 1]} plus the ${c} you carried: ${t}.` : `Write the front digit: ${t}.`, out)); } else { out = (t % 10) + out; steps.push(s(`Add neighbours: ${x} + ${d[i - 1]}${c ? ` + ${c} carried` : ''} = ${t}.${t > 9 ? ` Write ${t % 10}, carry 1.` : ''}`, out)); } c = t > 9 ? 1 : 0; } return { steps, answer: fmt(n * 11) }; },
    truth: ([n]) => fmt(n * 11), ask: ([n]) => `${fmt(n)} × 11`, why: 'Times 11 is times 10 plus times 1: the number added to a copy of itself moved one place, so every digit meets its neighbour.', deal: (r) => [int(r, 12, r() < 0.6 ? 99 : 9999)],
  },
  {
    id: 'trachtenberg', name: 'Trachtenberg rules', group: 'multiply', from: 'Jakow Trachtenberg, who built the system while a prisoner in Nazi camps', hook: 'Times 5, 6, 7, 8, 9, 11 or 12 with no times tables at all.',
    inputs: [{ label: 'Any number', min: 1, max: 9999999 }, { label: 'Times 5 to 12', min: 5, max: 12 }], start: [693, 7], check: ([, m]) => (RULES[m] ? null : 'There are rules for 5, 6, 7, 8, 9, 11 and 12'),
    work: ([n, m]) => { const d = digits(n).reverse(), { rule, f } = RULES[m], steps = [s(`The rule for ${m}: ${rule.charAt(0).toLowerCase()}${rule.slice(1)}. The neighbour is the digit to the right, and halves round down.`, `${n} × ${m}`)]; let c = 0, out = ''; for (let i = 0; i <= d.length; i++) { const x = d[i] ?? 0, nb = d[i - 1] ?? 0, w = i === 0 ? 'last' : i === d.length ? 'lead' : 'mid', raw = f(x, nb, w), t = raw + c; if (i === d.length) { if (t) out = t + out; } else out = (t % 10) + out; steps.push(s(`${w === 'lead' ? 'Past the front' : `Digit ${x}, neighbour ${nb}`}: ${raw}${c ? ` + ${c} carried = ${t}` : ''}.${i < d.length && t > 9 ? ` Write ${t % 10}, carry ${Math.floor(t / 10)}.` : ''}`, out)); c = Math.floor(t / 10); } return { steps, answer: product([n, m]) }; },
    truth: product, ask: times, why: 'Each rule is a times table in disguise. For 6: six times a digit is ten times half of it plus one times itself. The half belongs one place to the left, which is why you pick it up from the neighbour.',
    deal: (r) => [int(r, 100, 9999), pick(r, [5, 6, 7, 8, 9, 11, 12])],
  },
  {
    id: 'lattice', name: 'Lattice', group: 'multiply', from: 'Used in medieval India, the Arab world and Europe; who was first is disputed. Also called gelosia, after Italian window grilles', draw: 'lattice', hook: 'Every small product gets its own box, so carrying waits until the end.', inputs: two('Across the top', 'Down the side'), start: [58, 213],
    work: ([a, b]) => { let c = 0; const D = diagonals(a, b), res: string[] = []; const steps = [s(`Draw a grid ${digits(a).length} wide and ${digits(b).length} tall. Write ${a} along the top and ${b} down the right.`), s('Multiply each pair of digits. Tens go above the slash, ones below.')]; D.forEach((t, k) => { const v = t + c; if (k < D.length - 1) { res.unshift(String(v % 10)); c = Math.floor(v / 10); } else res.unshift(String(v)); if (k < D.length - 1 || v) steps.push(s(`Add along ${k === 0 ? 'the bottom-right' : 'the next'} diagonal: ${t}${v !== t ? ` + ${v - t} carried = ${v}` : ''}.`, res.join('').replace(/^0+(?=\d)/, ''))); }); return { steps, answer: product([a, b]) }; },
    truth: product, ask: times, why: 'Each diagonal holds digits of the same place value: a tens digit here lines up with a ones digit from the box beside it.', deal: (r) => [int(r, 12, 99), int(r, 12, 999)],
  },
  {
    id: 'peasant', name: 'Halve and double', group: 'multiply', from: 'Ancient Egypt, and later called Russian peasant multiplication', hook: 'Multiply anything if you can only halve, double and add.', inputs: two('Halve this', 'Double this', 9999), start: [13, 24],
    work: ([a, b]) => { const steps: Step[] = [], keep: number[] = []; let x = a, y = b; while (x >= 1) { const odd = x % 2 === 1; if (odd) keep.push(y); steps.push(s(`${x} is ${odd ? 'odd, so keep' : 'even, so cross out'} ${fmt(y)}.${x > 1 ? ` Halve to ${x >> 1}${odd ? ' (drop the half)' : ''}, double to ${fmt(y * 2)}.` : ''}`, `${x}   ·   ${odd ? fmt(y) : '✕'}`)); x >>= 1; y *= 2; } steps.push(s(keep.length > 1 ? `Add what you kept: ${keep.map(fmt).join(' + ')}.` : 'Only one row was kept, so that is the answer.', product([a, b]))); return { steps, answer: product([a, b]) }; },
    truth: product, ask: times, why: 'Halving and noting odd or even writes the first number in binary. You are adding the second number once for each binary 1.', deal: (r) => [int(r, 11, 40), int(r, 12, 60)],
  },
  {
    id: 'middle', name: 'Meet in the middle', group: 'multiply', from: 'Difference of squares', hook: '47 × 53 is just 50² − 3².', inputs: two('First number', 'Second number', 9999), start: [47, 53], check: ([a, b]) => ((a + b) % 2 ? 'Pick two odd or two even numbers, so there is a whole number halfway between' : null),
    work: ([a, b]) => { const m = (a + b) / 2, d = Math.abs(a - b) / 2; return { answer: product([a, b]), steps: [s(`Halfway between them is ${m}. Each is ${d} away.`, `${m} ± ${d}`), s(`Square the middle: ${fmt(m * m)}.`, `${m}² = ${fmt(m * m)}`), s(`Take away the gap squared: ${d}² = ${d * d}.`, `${fmt(m * m)} − ${d * d}`), s('That’s it.', product([a, b]))] }; },
    truth: product, ask: times, why: '(m + d)(m − d) = m² − d².', deal: (r) => { const m = int(r, 2, 9) * 10, d = int(r, 1, 6); return [m - d, m + d]; },
  },
  {
    id: 'five', name: 'Times 5, 25 or 125', group: 'multiply', from: 'Everywhere', hook: 'Don’t multiply. Halve instead.', inputs: [{ label: 'Number', min: 1, max: 99999 }, { label: '5, 25 or 125', min: 5, max: 125 }], start: [48, 25], check: ([, m]) => ([5, 25, 125].includes(m) ? null : 'The second number has to be 5, 25 or 125'),
    work: ([n, m]) => { const h = m === 5 ? 1 : m === 25 ? 2 : 3, B = 10 ** h; let x = n; const steps = [s(`${m} is ${fmt(B)} ÷ ${2 ** h}. So halve ${h === 1 ? 'once' : h === 2 ? 'twice' : 'three times'}, then multiply by ${fmt(B)}.`, `${fmt(n)} × ${m}`)]; for (let i = 0; i < h; i++) { x /= 2; steps.push(s(`Halve: ${fmt(tidy(x))}.`, fmt(tidy(x)))); } steps.push(s(`Move the point ${plural(h, 'place')}.`, product([n, m]))); return { steps, answer: product([n, m]) }; },
    truth: product, ask: times, why: '5 = 10/2, 25 = 100/4 and 125 = 1000/8.', deal: (r) => { const m = pick(r, [5, 25, 25, 125]); return [int(r, 3, 24) * (m === 5 ? 2 : m === 25 ? 4 : 8), m]; },
  },
  {
    id: 'nines', name: 'Times 99 or 999', group: 'multiply', from: 'Ekanyunena sutra: by one less than the one before', hook: '637 × 999 without writing anything down.', inputs: [{ label: 'Number', min: 1, max: 99999 }, { label: '9, 99, 999…', min: 9, max: 99999 }], start: [637, 999],
    check: ([n, m]) => (!/^9+$/.test(String(m)) ? 'The second number has to be all nines' : String(n).length > String(m).length ? 'Use at least as many nines as the other number has digits' : null),
    work: ([n, m]) => { const k = String(m).length, l = n - 1, right = m - l; return { answer: product([n, m]), steps: [s(`Take 1 away from ${n}: ${l}. That’s the left half.`, `${l} | …`), s(`For the right half, take ${l} from ${m}. No borrowing: every digit comes from 9.`, `${l} | ${pad(right, k)}`), s('Push them together.', product([n, m]))] }; },
    truth: product, ask: times, why: 'n × 999 = n × 1000 − n = (n − 1) × 1000 + (1000 − n).', deal: (r) => { const k = int(r, 2, 3); return [int(r, 10 ** (k - 1), 10 ** k - 1), 10 ** k - 1]; },
  },
  {
    id: 'pair10', name: 'Same tens, ends make 10', group: 'multiply', from: 'Antyayordashake’pi sutra', hook: '43 × 47: the tens match and 3 + 7 is 10.', inputs: two('First number', 'Second number', 9999), start: [43, 47], check: ([a, b]) => (Math.floor(a / 10) === Math.floor(b / 10) && (a % 10) + (b % 10) === 10 ? null : 'The front parts must match and the last digits must add to 10, like 43 and 47'),
    work: ([a, b]) => { const t = Math.floor(a / 10), u = a % 10, v = b % 10; return { answer: product([a, b]), steps: [s(`The front part is ${t}. Multiply it by the next number up: ${t} × ${t + 1} = ${fmt(t * (t + 1))}.`, `${t * (t + 1)} | …`), s(`Multiply the ends: ${u} × ${v} = ${u * v}. Use two places.`, `${t * (t + 1)} | ${pad(u * v, 2)}`), s('Push them together.', product([a, b]))] }; },
    truth: product, ask: times, why: '(10t + u)(10t + v) with u + v = 10 is 100t² + 100t + uv = 100·t(t + 1) + uv.', deal: (r) => { const t = int(r, 2, 11) * 10, u = int(r, 1, 9); return [t + u, t + 10 - u]; },
  },
  {
    id: 'teens', name: 'Teens times teens', group: 'multiply', from: 'Vedic, base 10', hook: '13 × 17 before anyone finds a pen.', inputs: [{ label: 'First', min: 11, max: 19 }, { label: 'Second', min: 11, max: 19 }], start: [13, 17],
    work: ([a, b]) => { const u = a - 10, v = b - 10; return { answer: product([a, b]), steps: [s(`Add the second number’s ones to the first: ${a} + ${v} = ${a + v}.`, String(a + v)), s(`Put a zero on it.`, String((a + v) * 10)), s(`Add ones times ones: ${u} × ${v} = ${u * v}.`, `${(a + v) * 10} + ${u * v}`), s('Done.', product([a, b]))] }; },
    truth: product, ask: times, why: '(10 + u)(10 + v) = 10(10 + u + v) + uv.', deal: (r) => [int(r, 11, 19), int(r, 11, 19)],
  },
  {
    id: 'leftright', name: 'Left to right', group: 'multiply', from: 'How stage calculators such as Arthur Benjamin do it', hook: 'Biggest part first, so you can start saying the answer early.', inputs: [{ label: 'Number', min: 11, max: 99999 }, { label: 'One digit', min: 2, max: 9 }], start: [648, 7],
    work: ([n, m]) => { const d = digits(n); let t = 0; const steps = d.map((x, i) => { const part = x * 10 ** (d.length - 1 - i), p = part * m, old = t; t += p; return x || !i ? s(`${fmt(part)} × ${m} = ${fmt(p)}.${old ? ` Running total: ${fmt(old)} + ${fmt(p)} = ${fmt(t)}.` : ''}`, fmt(t)) : s('A zero adds nothing.', fmt(t)); }); return { steps, answer: product([n, m]) }; },
    truth: product, ask: times, why: 'You only ever hold one running total in your head, and the front digits, the ones that matter most, are right from the start.', deal: (r) => [int(r, 23, 999), int(r, 3, 9)],
  },
  {
    id: 'nine', name: 'Nine times table on your fingers', group: 'multiply', from: 'Classrooms everywhere', draw: 'nine', hook: 'Fold one finger and read the answer off your hands.', inputs: [{ label: 'Times 9', min: 1, max: 10 }], start: [7],
    work: ([n]) => ({ answer: fmt(n * 9), steps: [s('Hold up both hands and number the fingers 1 to 10 from the left.'), s(`Fold down finger ${n}.`, `9 × ${n}`), s(`Fingers left of the fold are tens: ${n - 1}. Fingers right of it are ones: ${10 - n}.`, `${n - 1} | ${10 - n}`), s('Read them together.', fmt(n * 9))] }),
    truth: ([n]) => fmt(n * 9), ask: ([n]) => `9 × ${n}`, why: '9n = 10n − n = 10(n − 1) + (10 − n).', deal: (r) => [int(r, 2, 10)],
  },
  {
    id: 'fists', name: 'Six to ten on your fists', group: 'multiply', from: 'Common in the Middle Ages, sometimes called European peasant multiplication', draw: 'fists', hook: 'The hard half of the times table, done with your hands.', inputs: [{ label: 'First', min: 6, max: 10 }, { label: 'Second', min: 6, max: 10 }], start: [7, 8],
    work: ([a, b]) => { const x = a - 5, y = b - 5; return { answer: product([a, b]), steps: [s('A closed fist is 5. Raise one finger for each number above 5.'), s(`${a} is ${plural(x, 'finger')} up, ${b} is ${plural(y, 'finger')} up.`, times([a, b])), s(`Every raised finger is 10: ${x + y} up makes ${10 * (x + y)}.`, String(10 * (x + y))), s(`Multiply the folded fingers: ${5 - x} × ${5 - y} = ${(5 - x) * (5 - y)}. Add it on.`, product([a, b]))] }; },
    truth: product, ask: times, why: '10(x + y) + (5 − x)(5 − y) = 25 + 5x + 5y + xy = (5 + x)(5 + y).', deal: (r) => [int(r, 6, 9), int(r, 6, 9)],
  },
  {
    id: 'quarter', name: 'Quarter squares', group: 'multiply', from: 'Printed tables, 1817 onwards, before calculators', hook: 'Turn multiplying into one subtraction with a table of squares.', inputs: two('First number', 'Second number', 999), start: [37, 23],
    work: ([a, b]) => { const p = a + b, d = Math.abs(a - b), q = (n: number) => Math.floor((n * n) / 4); return { answer: product([a, b]), steps: [s(`Add them and subtract them: ${p} and ${d}.`, `${p}   ${d}`), s(`Look up a quarter of each square, dropping any fraction: ${fmt(q(p))} and ${fmt(q(d))}.`, `${fmt(q(p))}   ${fmt(q(d))}`), s('Subtract.', `${fmt(q(p))} − ${fmt(q(d))}`), s('That is the product.', product([a, b]))] }; },
    truth: product, ask: times, why: '(a + b)²/4 − (a − b)²/4 = ab. The sum and difference are both odd or both even, so the dropped quarters cancel.', deal: (r) => [int(r, 12, 60), int(r, 12, 60)],
  },
];
function baseOf(a: number, b: number) { const m = Math.sqrt(a * b); return [10, 100, 1000].reduce((x, y) => (Math.abs(Math.log(m / y)) < Math.abs(Math.log(m / x)) ? y : x)); }
/** Lattice diagonal totals from the bottom right, before carrying. */
export function diagonals(a: number, b: number): number[] {
  const A = digits(a), B = digits(b), out = Array.from({ length: A.length + B.length }, () => 0);
  A.forEach((x, i) => B.forEach((y, j) => { const k = A.length - 1 - i + (B.length - 1 - j); out[k] += (x * y) % 10; out[k + 1] += Math.floor((x * y) / 10); }));
  return out;
}

const square = (a: number[]) => fmt(a[0] ** 2);
const SQUARES: Trick[] = [
  {
    id: 'sq5', name: 'Squares ending in 5', group: 'squares', from: 'Ekadhikena sutra: by one more than the one before', hook: '85² is 8 × 9, then 25.', inputs: [{ label: 'Ends in 5', min: 5, max: 9995 }], start: [85], check: ([n]) => (n % 10 === 5 ? null : 'Pick a number that ends in 5'),
    work: ([n]) => { const t = (n - 5) / 10; return { answer: square([n]), steps: [s(`Cover the 5. That leaves ${t}.`, `${t} | 5`), s(`Multiply it by the next number: ${t} × ${t + 1} = ${fmt(t * (t + 1))}.`, `${t * (t + 1)} | …`), s('Write 25 after it. Always 25.', square([n]))] }; },
    truth: square, ask: ([n]) => `${fmt(n)}²`, why: '(10t + 5)² = 100t² + 100t + 25 = 100·t(t + 1) + 25.', deal: (r) => [int(r, 1, 19) * 10 + 5],
  },
  {
    id: 'sq50', name: 'Squares near 50', group: 'squares', from: 'Yavadunam sutra: by however much it falls short', hook: '47² starts from 25, not from scratch.', inputs: [{ label: '30 to 70', min: 30, max: 70 }], start: [47],
    work: ([n]) => { const d = n - 50, left = 25 + d, q = d * d; return { answer: square([n]), steps: [s(`${n} is ${d === 0 ? 'exactly' : `${Math.abs(d)} ${d < 0 ? 'below' : 'above'}`} 50.`, `50 ${signed(d)}`), s(`Start from 25 and ${d < 0 ? 'take away' : 'add'} ${Math.abs(d)}: ${left}. That’s hundreds.`, `${left} | …`), s(`Square the gap: ${q}.${q > 99 ? ` It’s over 99, so carry the ${Math.floor(q / 100)}.` : ''}`, q > 99 ? `${left} + ${Math.floor(q / 100)} | ${pad(q % 100, 2)}` : `${left} | ${pad(q, 2)}`), s('Push them together.', square([n]))] }; },
    truth: square, ask: ([n]) => `${n}²`, why: '(50 + d)² = 2500 + 100d + d² = 100(25 + d) + d².', deal: (r) => [50 + pick(r, [-1, 1]) * int(r, 1, 14)],
  },
  {
    id: 'sqany', name: 'Square anything', group: 'squares', from: 'Arthur Benjamin’s stage method', hook: 'Round to a friendly number, balance it, add the gap squared.', inputs: [{ label: 'Number', min: 11, max: 9999 }], start: [37],
    work: ([n]) => { const B = n < 100 ? 10 : n < 1000 ? 100 : 1000, up = Math.round(n / B) * B || B, d = up - n, o = n - d; return { answer: square([n]), steps: d === 0 ? [s('Already round. Square the front and add the zeros.', square([n]))] : [s(`Go ${d > 0 ? 'up' : 'down'} ${Math.abs(d)} to reach ${fmt(up)}. Go ${Math.abs(d)} the other way to balance: ${fmt(o)}.`, `${fmt(up)} × ${fmt(o)}`), s(`Multiply those: ${fmt(up * o)}.`, fmt(up * o)), s(`Add the step squared: ${Math.abs(d)}² = ${fmt(d * d)}.`, `${fmt(up * o)} + ${fmt(d * d)}`), s('Done.', square([n]))] }; },
    truth: square, ask: ([n]) => `${fmt(n)}²`, why: 'n² = (n + d)(n − d) + d².', deal: (r) => [int(r, 13, 99)],
  },
  {
    id: 'duplex', name: 'Duplex squares', group: 'squares', from: 'Dwandwa yoga, Vedic Mathematics', hook: 'Square a number of any length in one line.', inputs: [{ label: 'Number', min: 11, max: 99999 }], start: [234],
    work: ([n]) => { const d = digits(n), L = d.length, dup = (x: number[]) => { let t = 0; for (let i = 0, j = x.length - 1; i <= j; i++, j--) t += i === j ? x[i] ** 2 : 2 * x[i] * x[j]; return t; }; const steps = [s('The duplex of one digit is its square. Of a pair, twice their product. Of more, pair them from the outside in.')]; let c = 0, out = ''; for (let k = 0; k < 2 * L - 1; k++) { const part = d.slice(Math.max(0, L - 1 - k), Math.min(L, 2 * L - 1 - k)), v = dup(part), t = v + c, last = k === 2 * L - 2; out = (last ? String(t) : String(t % 10)) + out; steps.push(s(`Duplex of ${part.join('')} is ${v}.${c ? ` Plus ${c} carried: ${t}.` : ''}${!last && t > 9 ? ` Write ${t % 10}, carry ${Math.floor(t / 10)}.` : ''}`, out)); c = Math.floor(t / 10); } return { steps, answer: square([n]) }; },
    truth: square, ask: ([n]) => `${fmt(n)}²`, why: 'It is vertically and crosswise with both numbers the same, so every cross happens twice.', deal: (r) => [int(r, 21, 499)],
  },
  {
    id: 'cbrt', name: 'Instant cube roots', group: 'squares', from: 'A Martin Gardner favourite', hook: 'Someone cubes a secret number. You name it.', inputs: [{ label: 'A perfect cube', min: 1000, max: 970299 }], start: [19683], check: ([n]) => (icbrt(n) ** 3 === n ? null : 'That isn’t a perfect cube. Try 19,683 or 117,649'),
    work: ([n]) => { const u = n % 10, last = [0, 1, 8, 7, 4, 5, 6, 3, 2, 9][u], head = Math.floor(n / 1000), t = Math.floor(Math.cbrt(head) + 1e-9); return { answer: String(icbrt(n)), steps: [s(`Look at the last digit, ${u}. ${[2, 3, 7, 8].includes(u) ? '2 and 8 swap, 3 and 7 swap, the rest stay' : 'It stays the same; only 2 and 8, and 3 and 7, swap'}. So the root ends in ${last}.`, `? ${last}`), s(`Drop the last three digits: ${head}.`, String(head)), s(`The biggest cube that fits in ${head} is ${t}³ = ${t ** 3}. So it starts with ${t}.`, `${t}${last}`)] }; },
    truth: ([n]) => String(Math.round(Math.cbrt(n))), ask: ([n]) => `∛${fmt(n)}`, why: 'The cubes of 0 to 9 end in ten different digits, so the last digit gives the root away. Size gives the first.', deal: (r) => [int(r, 11, 99) ** 3],
  },
  {
    id: 'sqrt', name: 'Square roots of perfect squares', group: 'squares', from: 'Exam halls', hook: '√7056 in three glances.', inputs: [{ label: 'A perfect square', min: 100, max: 9801 }], start: [7056], check: ([n]) => (isSquare(n) ? null : 'That isn’t a perfect square. For those, try Roots by guessing well'),
    work: ([n]) => { const root = Math.sqrt(n), u = n % 10, head = Math.floor(n / 100), t = Math.floor(Math.sqrt(head)), ends = [0, 1, 4, 9, 6, 5].includes(u) ? ({ 0: [0], 1: [1, 9], 4: [2, 8], 5: [5], 6: [4, 6], 9: [3, 7] } as Record<number, number[]>)[u] : []; const mid = (10 * t + 5) ** 2; return { answer: String(root), steps: [s(`Drop the last two digits: ${head}. The biggest square inside is ${t}² = ${t * t}, so it starts with ${t}.`, `${t} ?`), s(`It ends in ${u}, so the root ends in ${ends.join(' or ')}.`, ends.map((e) => `${t}${e}`).join('  or  ')), ...(ends.length > 1 ? [s(`Compare with ${t}5² = ${fmt(mid)}. ${fmt(n)} is ${n > mid ? 'bigger' : 'smaller'}, so take the ${n > mid ? 'bigger' : 'smaller'} one.`, String(root))] : [s('Only one choice.', String(root))])] }; },
    truth: ([n]) => String(Math.sqrt(n)), ask: ([n]) => `√${fmt(n)}`, why: 'Squares can only end in 0, 1, 4, 5, 6 or 9, and squaring a number ending in 5 is easy, so it makes a good fence.', deal: (r) => [int(r, 12, 99) ** 2],
  },
  {
    id: 'sqrtapprox', name: 'Roots by guessing well', group: 'squares', from: 'Often credited to ancient Babylon. It is also one step of Newton’s method', hook: '√70 to two decimals with one division.', inputs: [{ label: 'Any number', min: 5, max: 99999 }], start: [70], quiz: false, estimate: { real: ([n]) => Math.sqrt(n), within: 0.025 },
    work: ([n]) => { const r = Math.max(1, Math.round(Math.sqrt(n))), g = n - r * r, e = r + g / (2 * r); return { answer: g ? `≈ ${Number(e.toFixed(4))}` : String(r), steps: g ? [s(`The nearest square is ${r}² = ${fmt(r * r)}.`, `${r}² = ${fmt(r * r)}`), s(`${fmt(n)} is ${Math.abs(g)} ${g > 0 ? 'more' : 'less'}.`, signed(g)), s(`Divide that by twice the root: ${Math.abs(g)} ÷ ${2 * r} = ${Number((Math.abs(g) / (2 * r)).toFixed(4))}.`, `${r} ${g > 0 ? '+' : '−'} ${Number((Math.abs(g) / (2 * r)).toFixed(4))}`), s('That’s your root, near enough for most options.', `≈ ${Number(e.toFixed(4))}`)] : [s('That’s a perfect square.', String(r))] }; },
    truth: ([n]) => String(Math.sqrt(n)), ask: ([n]) => `√${fmt(n)}`, why: '(r + e)² = r² + 2re + e². When e is small, e² hardly counts, so e is about the gap over 2r.', deal: (r) => [int(r, 20, 400)],
  },
  {
    id: 'fifth', name: 'Fifth roots by eye', group: 'squares', from: 'Lightning calculators’ party piece', hook: 'Looks impossible. Easier than cube roots.', inputs: [{ label: 'A perfect fifth power', min: 100000, max: 9509900499 }], start: [147008443], check: ([n]) => (Math.round(n ** 0.2) ** 5 === n ? null : 'That isn’t a fifth power. Try 147,008,443'),
    work: ([n]) => { const u = n % 10, head = Math.floor(n / 100000), t = Math.floor(head ** 0.2 + 1e-9); return { answer: String(Math.round(n ** 0.2)), steps: [s(`The last digit never changes. It ends in ${u}, so the root ends in ${u}.`, `? ${u}`), s(`Drop the last five digits: ${fmt(head)}.`, fmt(head)), s(`Fifth powers go 1, 32, 243, 1024, 3125, 7776, 16807, 32768, 59049. The biggest that fits is ${t}⁵.`, `${t}${u}`)] }; },
    truth: ([n]) => String(Math.round(n ** 0.2)), ask: ([n]) => `⁵√${fmt(n)}`, why: 'n⁵ and n always end in the same digit, because n⁵ − n divides by both 2 and 5.', deal: (r) => [int(r, 11, 99) ** 5],
  },
];

const ADD: Trick[] = [
  {
    id: 'leftadd', name: 'Add from the left', group: 'add', from: 'Mental calculators', hook: 'The big sum you’d normally reach for a calculator for.', inputs: two('First number', 'Second number', 9999999), start: [4678, 2859],
    work: ([a, b]) => { const d = digits(b); let t = a; const steps = [s(`Start with ${fmt(a)} and add ${fmt(b)} one place at a time, biggest first.`, fmt(a))]; d.forEach((x, i) => { if (!x) return; const p = x * 10 ** (d.length - 1 - i); t += p; steps.push(s(`Add ${fmt(p)}.`, fmt(t))); }); return { steps, answer: fmt(a + b) }; },
    truth: ([a, b]) => fmt(a + b), ask: ([a, b]) => `${fmt(a)} + ${fmt(b)}`, why: 'One running total is easier to hold than a column of carries, and you know roughly where you’ll land after the first step.', deal: (r) => [int(r, 120, 9999), int(r, 120, 9999)],
  },
  {
    id: 'round', name: 'Round, then repair', group: 'add', from: 'Shopkeepers', hook: '398 is really 400 with a small debt.', inputs: two('First number', 'Close to a round number', 9999999), start: [267, 398],
    work: ([a, b]) => { const B = b < 100 ? 10 : b < 1000 ? 100 : 1000, up = Math.round(b / B) * B || B, d = up - b; return { answer: fmt(a + b), steps: [s(`${fmt(b)} is ${d === 0 ? 'already round' : `${fmt(up)} ${d > 0 ? 'minus' : 'plus'} ${Math.abs(d)}`}.`, fmt(up)), s(`Add the round one: ${fmt(a)} + ${fmt(up)}.`, fmt(a + up)), s(d === 0 ? 'Nothing to repair.' : `Now repair it: ${d > 0 ? 'take away' : 'add'} ${Math.abs(d)}.`, fmt(a + b))] }; },
    truth: ([a, b]) => fmt(a + b), ask: ([a, b]) => `${fmt(a)} + ${fmt(b)}`, why: 'You moved the second number to make it easy, then moved the answer back by the same amount.', deal: (r) => [int(r, 120, 990), int(r, 2, 9) * 100 - int(r, 1, 4)],
  },
  {
    id: 'from1000', name: 'Subtract from 1000', group: 'add', from: 'Nikhilam sutra: all from 9 and the last from 10', hook: 'Change from a thousand with no borrowing.', inputs: [{ label: 'Take away', min: 1, max: 9999999 }], start: [638],
    work: ([n]) => { const k = String(n).length, B = 10 ** k; let i = k - 1; const d = digits(n); while (i > 0 && d[i] === 0) i--; const out = d.map((x, j) => (j < i ? 9 - x : j === i ? 10 - x : 0)); return { answer: fmt(B - n), steps: [s(`Take ${n} from ${fmt(B)}. Go left to right.`, `${fmt(B)} − ${n}`), ...(i > 0 ? [s(`Every digit but the last from 9: ${d.slice(0, i).map((x) => `9 − ${x} = ${9 - x}`).join(', ')}.`, out.slice(0, i).join('') + '…')] : []), s(`The last${i < k - 1 ? ' one before the zeros' : ''} from 10: 10 − ${d[i]} = ${10 - d[i]}.${i < k - 1 ? ' The zeros stay.' : ''}`, fmt(B - n))] }; },
    truth: ([n]) => fmt(10 ** String(n).length - n), ask: ([n]) => `${fmt(10 ** String(n).length)} − ${fmt(n)}`, why: '1000 is 999 + 1. Taking from 999 never borrows, and the extra 1 turns the last 9 into a 10.', deal: (r) => [int(r, 101, 9998)],
  },
  {
    id: 'countup', name: 'Subtract by counting up', group: 'add', from: 'Giving change', hook: 'Climb from the small number to the big one.', inputs: two('From', 'Take away', 999999), start: [503, 278], check: ([a, b]) => (a > b ? null : 'The first number has to be the bigger one'),
    work: ([a, b]) => { const steps = [s(`How far is it from ${fmt(b)} up to ${fmt(a)}? Jump by round numbers.`, `${fmt(b)} → ${fmt(a)}`)]; let x = b, t = 0; for (const B of [10, 100, 1000, 10000, 100000]) { const nx = Math.ceil(x / B) * B; if (nx > a || nx === x) { if (nx > a) break; continue; } t += nx - x; steps.push(s(`Up ${nx - x} to ${fmt(nx)}.`, `+${fmt(nx - x)}`)); x = nx; } if (a > x) { t += a - x; steps.push(s(`Up ${fmt(a - x)} to ${fmt(a)}.`, `+${fmt(a - x)}`)); } steps.push(s('Add your jumps.', fmt(t))); return { steps, answer: fmt(t) }; },
    truth: ([a, b]) => fmt(a - b), ask: ([a, b]) => `${fmt(a)} − ${fmt(b)}`, why: 'A difference is a distance, and distances can be walked in easy pieces.', deal: (r) => { const b = int(r, 113, 700); return [b + int(r, 60, 299), b]; },
  },
  {
    id: 'gauss', name: 'Add a whole run', group: 'add', from: 'Told of Gauss as a schoolboy', hook: '1 + 2 + … + 100 in one multiplication.', inputs: [{ label: 'From', min: 1, max: 99999 }, { label: 'To', min: 2, max: 99999 }], start: [1, 100], check: ([a, b]) => (b > a ? null : 'The second number has to be bigger'),
    work: ([a, b]) => { const n = b - a + 1, t = (n * (a + b)) / 2; return { answer: fmt(t), steps: [s(`Pair the ends: ${a} + ${b} = ${fmt(a + b)}. The next pair in makes the same.`, `${a} + ${b} = ${fmt(a + b)}`), s(`There are ${fmt(n)} numbers, so ${fmt(n / 2)} pairs.`, `${fmt(n / 2)} × ${fmt(a + b)}`), s('Multiply.', fmt(t))] }; },
    truth: ([a, b]) => { let t = 0; for (let i = a; i <= b; i++) t += i; return fmt(t); }, ask: ([a, b]) => `${a} + ${a + 1} + … + ${b}`, why: 'Write the list forwards and backwards. Every column adds to the same thing, and you’ve counted everything twice.', deal: (r) => { const a = int(r, 1, 12); return [a, a + int(r, 9, 60)]; },
  },
];

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const monthDays = (m: number, y: number) => [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
const tests: [number, (n: number) => string][] = [
  [2, (n) => `ends in ${n % 10}`], [3, (n) => `digits add to ${digits(n).reduce((a, b) => a + b, 0)}`], [4, (n) => `last two digits are ${pad(n % 100, 2)}`], [5, (n) => `ends in ${n % 10}`], [6, () => 'needs both 2 and 3'],
  [7, (n) => `${Math.floor(n / 10)} − 2×${n % 10} = ${Math.floor(n / 10) - 2 * (n % 10)}`.replace('= -', '= −')], [8, (n) => `last three digits are ${pad(n % 1000, 3)}`], [9, (n) => `digits add to ${digits(n).reduce((a, b) => a + b, 0)}`],
  [11, (n) => `digits, adding and taking in turn, leave ${alt11(n)}`], [13, (n) => `${Math.floor(n / 10)} + 4×${n % 10} = ${Math.floor(n / 10) + 4 * (n % 10)}`],
];
const divisors = (n: number) => tests.filter(([d]) => n % d === 0).map(([d]) => d).join(', ') || 'none of them';

const DIVIDE: Trick[] = [
  {
    id: 'div9', name: 'Divide by 9', group: 'divide', from: 'Vedic Mathematics', hook: 'Just keep a running total. No dividing.', inputs: [{ label: 'Number', min: 10, max: 999999 }], start: [2132], quiz: false,
    work: ([n]) => { const d = digits(n); let t = 0, q = 0; const steps = [s('Write each running total as you go. The last one is the remainder.', String(n))]; d.forEach((x, i) => { t += x; if (i < d.length - 1) q = q * 10 + t; steps.push(s(i === 0 ? `Bring down ${x}.` : `Add the next digit: ${t - x} + ${x} = ${t}.${i === d.length - 1 ? ' That’s the remainder.' : t > 9 ? ' It’s over 9, so carry the 1.' : ''}`, i === d.length - 1 ? `${fmt(q)} remainder ${t}` : fmt(q))); }); if (t >= 9) steps.push(s(`The remainder still holds ${plural(Math.floor(t / 9), 'nine')}. Move ${t >= 18 ? 'them' : 'it'} across.`, `${fmt(Math.floor(n / 9))} remainder ${n % 9}`)); return { steps, answer: `${fmt(Math.floor(n / 9))} remainder ${n % 9}` }; },
    truth: ([n]) => `${fmt(Math.floor(n / 9))} remainder ${n % 9}`, ask: ([n]) => `${fmt(n)} ÷ 9`, why: '10 ÷ 9 is 1 with 1 left over, so each digit passes itself on to the next place.', deal: (r) => [int(r, 100, 9999)],
  },
  {
    id: 'div5', name: 'Divide by 5, 25 or 125', group: 'divide', from: 'Everywhere', hook: 'Double it and move the point.', inputs: [{ label: 'Number', min: 1, max: 999999 }, { label: '5, 25 or 125', min: 5, max: 125 }], start: [342, 5], check: ([, m]) => ([5, 25, 125].includes(m) ? null : 'The second number has to be 5, 25 or 125'),
    work: ([n, m]) => { const h = m === 5 ? 1 : m === 25 ? 2 : 3; let x = n; const steps = [s(`Dividing by ${m} is multiplying by ${2 ** h}, then dividing by ${fmt(10 ** h)}.`, `${fmt(n)} ÷ ${m}`)]; for (let i = 0; i < h; i++) { x *= 2; steps.push(s('Double.', fmt(x))); } steps.push(s(`Move the point ${plural(h, 'place')} left.`, fmt(tidy(n / m)))); return { steps, answer: fmt(tidy(n / m)) }; },
    truth: ([n, m]) => fmt(tidy(n / m)), ask: ([n, m]) => `${fmt(n)} ÷ ${m}`, why: '1/5 = 2/10, 1/25 = 4/100 and 1/125 = 8/1000.', deal: (r) => { const m = pick(r, [5, 5, 25]); return [int(r, 21, 990), m]; },
  },
  {
    id: 'divides', name: 'What divides it?', group: 'divide', from: 'Divisibility rules, old and new', hook: 'Test 2 to 13 without a single division.', inputs: [{ label: 'Number', min: 10, max: 99999999 }], start: [10010], quiz: false,
    work: ([n]) => ({ steps: tests.map(([d, f]) => s(`By ${d}: ${f(n)}. ${n % d ? 'No.' : 'Yes.'}`, `${d}  ${n % d ? '✕' : '✓'}`)), answer: divisors(n) }), truth: ([n]) => divisors(n), ask: ([n]) => `What divides ${fmt(n)}?`,
    why: 'Each rule swaps the number for a smaller one with the same remainder question. For 7: taking 2 × the last digit from the rest is the same as removing 21s.', deal: (r) => [int(r, 100, 99999)],
  },
  {
    id: 'castout', name: 'Catch a wrong answer', group: 'divide', from: 'Casting out nines, known for over a thousand years', hook: 'Check a multiplication by adding digits.', inputs: [...two('First number', 'Second number', 99999), { label: 'Claimed answer', min: 1, max: 9999999999 }], start: [482, 357, 172174], quiz: false,
    work: ([a, b, c]) => { const x = root9(a), y = root9(b), z = root9(x * y), w = root9(c), e1 = (alt11(a) * alt11(b)) % 11, e2 = alt11(c), ok = z === w && e1 === e2; return { answer: ok ? 'It passes both tests' : 'It’s wrong', steps: [s(`Add the digits of each number until one is left: ${a} gives ${x}, ${b} gives ${y}.`, `${x} × ${y}`), s(`Multiply those and add digits again: ${x * y} gives ${z}.`, String(z)), s(`The claimed answer gives ${w}. ${z === w ? 'They match.' : 'They don’t match, so it’s wrong.'}`, `${z} ${z === w ? '=' : '≠'} ${w}`), s(`Nines can’t see swapped digits, so test elevens too: add and take digits in turn from the right. ${e1} against ${e2}. ${e1 === e2 ? 'Match.' : 'No match, so it’s wrong.'}`, `${e1} ${e1 === e2 ? '=' : '≠'} ${e2}`)] }; },
    truth: ([a, b, c]) => ((a * b - c) % 99 === 0 ? 'It passes both tests' : 'It’s wrong'), ask: ([a, b, c]) => `${fmt(a)} × ${fmt(b)} = ${fmt(c)}?`, why: 'A number and its digit sum leave the same remainder when divided by 9. A mismatch proves a mistake. A match is strong evidence, not proof: an error of exactly 99, 198… slips through.', deal: (r) => { const a = int(r, 12, 999), b = int(r, 12, 999); return [a, b, a * b + (r() < 0.5 ? 0 : pick(r, [10, -9, 100, 1, 90]))]; },
  },
];

const pct = (x: number) => `${tidy(x)}%`;
const PERCENT: Trick[] = [
  {
    id: 'pswap', name: 'Swap the percent', group: 'percent', from: 'Hiding in plain sight', hook: '8% of 50 is 50% of 8.', inputs: [{ label: 'Percent', min: 1, max: 1000 }, { label: 'Of', min: 1, max: 100000 }], start: [8, 50],
    work: ([p, n]) => ({ answer: fmt(tidy((p * n) / 100)), steps: [s(`${p}% of ${fmt(n)} looks awkward.`, `${p}% of ${fmt(n)}`), s('Swap them. It’s the same thing.', `${fmt(n)}% of ${p}`), s(n === 50 ? `Half of ${p}.` : n === 25 ? `A quarter of ${p}.` : n === 75 ? `Three quarters of ${p}.` : n === 100 ? `All of ${p}.` : `Take whichever way round is easier.`, fmt(tidy((p * n) / 100)))] }),
    truth: ([p, n]) => fmt(tidy((p * n) / 100)), ask: ([p, n]) => `${p}% of ${fmt(n)}`, why: 'Both are p × n ÷ 100, and multiplying doesn’t care about order.', deal: (r) => [int(r, 2, 48), pick(r, [50, 25, 75, 20, 10])],
  },
  {
    id: 'pbuild', name: 'Build any percent', group: 'percent', from: 'Tipping and sales', hook: '17% is 10 + 5 + 1 + 1.', inputs: [{ label: 'Percent', min: 1, max: 100 }, { label: 'Of', min: 1, max: 1000000 }], start: [17, 640],
    work: ([p, n]) => { let left = Math.round(p), t = 0; const steps = [s(`10% of ${fmt(n)} is ${fmt(tidy(n / 10))}. Move the point one place.`, fmt(tidy(n / 10)))]; for (const [q, how] of [[50, 'Half'], [10, 'A tenth'], [5, 'Half of 10%'], [1, 'A tenth of 10%']] as [number, string][]) { const k = Math.floor(left / q); if (!k) continue; left -= k * q; const v = (k * q * n) / 100; t += v; steps.push(s(`${k > 1 ? `${k} × ` : ''}${q}%: ${how.toLowerCase()}${k > 1 ? `, ${k} times` : ''} is ${fmt(tidy(v))}.`, `total ${fmt(tidy(t))}`)); } return { steps, answer: fmt(tidy((Math.round(p) * n) / 100)) }; },
    truth: ([p, n]) => fmt(tidy((Math.round(p) * n) / 100)), ask: ([p, n]) => `${p}% of ${fmt(n)}`, why: 'Percentages add up, so any of them can be made from easy ones.', deal: (r) => [pick(r, [15, 35, 45, 12, 65, 85, 5, 30]), int(r, 2, 40) * 20],
  },
  {
    id: 'successive', name: 'Two changes in a row', group: 'percent', from: 'Aptitude papers', hook: 'Up 20%, then down 20%, isn’t zero.', inputs: [{ label: 'First change %', min: -99, max: 500 }, { label: 'Second change %', min: -99, max: 500 }], start: [20, -20],
    work: ([a, b]) => { const net = tidy(a + b + (a * b) / 100); return { answer: `${net > 0 ? '+' : net < 0 ? '−' : ''}${pct(Math.abs(net))}`, steps: [s(`Add the changes: ${signed(a)} and ${signed(b)} make ${signed(a + b)}.`, `${signed(a + b)}`), s(`Multiply them and divide by 100: ${signed(tidy((a * b) / 100))}.`, `${signed(tidy((a * b) / 100))}`), s('Add the two.', `${net > 0 ? '+' : net < 0 ? '−' : ''}${pct(Math.abs(net))}`)] }; },
    truth: ([a, b]) => { const n = tidy(((1 + a / 100) * (1 + b / 100) - 1) * 100); return `${n > 0 ? '+' : n < 0 ? '−' : ''}${pct(Math.abs(n))}`; }, ask: ([a, b]) => `${signed(a)}% then ${signed(b)}%`, why: '(1 + a)(1 + b) = 1 + a + b + ab. The last bit is the change on the change.', deal: (r) => [pick(r, [10, 20, 25, 30, 50, -10, -20, -25]), pick(r, [10, 20, 40, -10, -20, -30, -50])], quiz: false,
  },
  {
    id: 'rule72', name: 'Rule of 72', group: 'percent', from: 'Bankers since at least 1494', hook: 'How long until your money doubles?', inputs: [{ label: 'Growth % a year', min: 1, max: 24 }], start: [8], quiz: false, estimate: { real: ([p]) => Math.log(2) / Math.log(1 + p / 100), within: 0.1 },
    work: ([p]) => ({ answer: `≈ ${Number((72 / p).toFixed(1))} years`, steps: [s('Divide 72 by the percent.', `72 ÷ ${p}`), s('That’s about how many years it takes to double.', `≈ ${Number((72 / p).toFixed(1))} years`)] }),
    truth: ([p]) => String(Math.log(2) / Math.log(1 + p / 100)), ask: ([p]) => `Doubling at ${p}%`, why: 'The exact answer is ln 2 ÷ ln(1 + p). That’s close to 69.3 ÷ p for tiny growth and drifts to 72 ÷ p around 8%. And 72 divides nicely by almost everything.', deal: (r) => [pick(r, [2, 3, 4, 6, 8, 9, 12])],
  },
];

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const powMod = (a: number, n: number, m: number) => { let r = 1, b = a % m; for (let k = n; k > 0; k = Math.floor(k / 2)) { if (k % 2) r = (r * b) % m; b = (b * b) % m; } return r; };
const LOGS: [number, number][] = [[2, 0.301], [3, 0.4771], [5, 0.699], [7, 0.8451]];
const JEE: Trick[] = [
  {
    id: 'unit', name: 'Last digit of a huge power', group: 'jee', from: 'Cyclicity', hook: '7¹²³ ends in what? You only need 123 ÷ 4.', inputs: [{ label: 'Number', min: 1, max: 999999 }, { label: 'Power', min: 1, max: 999999 }], start: [7, 123],
    work: ([a, n]) => { const u = a % 10, cyc: number[] = []; let x = u; do { cyc.push(x); x = (x * u) % 10; } while (x !== u); const L = cyc.length, k = n % L || L; return { answer: String(cyc[k - 1]), steps: [s(`Only the last digit matters: ${u}.`, `${u}ⁿ`), s(L === 1 ? `Powers of ${u} always end in ${u}.` : `Its powers end in ${cyc.join(', ')}, then repeat every ${L}.`, cyc.join(' → ')), ...(L > 1 ? [s(`${fmt(n)} ÷ ${L} leaves ${n % L}, so take the ${n % L ? nth(k) : 'last'} one.`, String(cyc[k - 1]))] : [])] }; },
    truth: ([a, n]) => String(powMod(a, n, 10)), ask: ([a, n]) => `Last digit of ${a}${power(n)}`, why: 'Multiplying only ever looks at the last digit to make the next last digit, and there are few enough of them that they must loop, always within 4.', deal: (r) => [int(r, 2, 99), int(r, 11, 400)],
  },
  {
    id: 'lasttwo', name: 'Last two digits of a power', group: 'jee', from: 'Aptitude and olympiad papers', hook: 'Square your way up and only keep two digits.', inputs: [{ label: 'Number', min: 2, max: 9999 }, { label: 'Power', min: 2, max: 9999 }], start: [43, 26],
    work: ([a, n]) => { const steps = [s(`Keep only the last two digits: ${pad(a % 100, 2)}. Square again and again, throwing the rest away.`, pad(a % 100, 2))]; const bits = n.toString(2).split('').reverse(); let sq = a % 100; const used: [number, number][] = []; bits.forEach((bit, i) => { if (i) { sq = (sq * sq) % 100; steps.push(s(`Power ${2 ** i}: ends in ${pad(sq, 2)}.`, pad(sq, 2))); } if (bit === '1') used.push([2 ** i, sq]); }); const ans = powMod(a, n, 100); steps.push(s(used.length > 1 ? `${n} = ${used.map(([p]) => p).join(' + ')}. Multiply those: ${used.map(([, v]) => pad(v, 2)).join(' × ')}.` : `${n} is one of the powers you made.`, pad(ans, 2))); return { steps, answer: pad(ans, 2) }; },
    truth: ([a, n]) => pad(powMod(a, n, 100), 2), ask: ([a, n]) => `Last two digits of ${a}${power(n)}`, why: 'Hundreds and beyond never come back to affect the last two digits. Two you’ll meet a lot: 76 to any power ends in 76, and 24 swaps between 24 and 76.', deal: (r) => [int(r, 11, 99), int(r, 5, 40)],
  },
  {
    id: 'smallx', name: 'Tiny changes to a power', group: 'jee', from: 'Binomial approximation', hook: '1.02⁵ is about 1 + 5 × 0.02. The physics paper runs on this.', inputs: [{ label: 'Close to 1', min: 0.9, max: 1.1 }, { label: 'Power', min: -10, max: 10 }], start: [1.02, 5], quiz: false, estimate: { real: ([b, n]) => b ** n, within: 0.03 }, check: ([b, n]) => (Math.abs((b - 1) * n) <= 0.2 ? null : 'The change times the power has to stay small, under about 0.2, or the estimate drifts'),
    work: ([b, n]) => { const x = tidy(b - 1), e = tidy(1 + n * x); return { answer: `≈ ${e}`, steps: [s(`${b} is 1 ${x < 0 ? '−' : '+'} ${Math.abs(x)}.`, `(1 ${x < 0 ? '−' : '+'} ${Math.abs(x)})`), s(`Multiply the small bit by the power: ${n} × ${x < 0 ? `(−${-x})` : x} = ${String(tidy(n * x)).replace('-', '−')}.`, String(tidy(n * x)).replace('-', '−')), s('Add it to 1.', `≈ ${e}`)] }; },
    truth: ([b, n]) => String(b ** n), ask: ([b, n]) => `${b}${power(n)}`, why: '(1 + x)ⁿ = 1 + nx + n(n−1)x²/2 + … and when x is tiny, everything after nx is dust. A power of ½ gives square roots, −1 gives 1/(1 + x).', deal: (r) => { const n = pick(r, [2, 3, 4, 5, 0.5, -1, -2]); return [tidy(1 + (pick(r, [-1, 1]) * int(r, 1, 3)) / 100), n]; },
  },
  {
    id: 'logs', name: 'Logs from four numbers', group: 'jee', from: 'Chemistry survival kit', hook: 'Remember 0.301 and 0.477 and you can build the rest.', inputs: [{ label: 'Number', min: 2, max: 1000000 }], start: [72], quiz: false, estimate: { real: ([n]) => Math.log10(n), within: 0.004 }, check: ([n]) => { let m = n; for (const [p] of LOGS) while (m % p === 0) m /= p; return m === 1 ? null : 'Pick a number built only from 2, 3, 5 and 7, like 72 or 350'; },
    work: ([n]) => { let m = n; const f: [number, number, number][] = []; for (const [p, l] of LOGS) { let k = 0; while (m % p === 0) { m /= p; k++; } if (k) f.push([p, k, l]); } const up = (k: number) => (k > 1 ? power(k) : ''), v = f.reduce((t, [, k, l]) => t + k * l, 0); return { answer: `≈ ${v.toFixed(3)}`, steps: [s('Know these: log 2 = 0.301, log 3 = 0.477, log 7 = 0.845. And log 5 is 1 − log 2 = 0.699.'), s(`Break it up: ${n} = ${f.map(([p, k]) => `${p}${up(k)}`).join(' × ')}.`, f.map(([p, k]) => `${p}${up(k)}`).join(' × ')), s('Powers come down in front, products become sums.', f.map(([p, k]) => `${k > 1 ? `${k} ` : ''}log ${p}`).join(' + ')), s(f.map(([, k, l]) => `${k > 1 ? `${k} × ` : ''}${l.toFixed(3)}`).join(' + '), `≈ ${v.toFixed(3)}`)] }; },
    truth: ([n]) => String(Math.log10(n)), ask: ([n]) => `log ${fmt(n)}`, why: 'log(ab) = log a + log b, so the logs of a few primes are the logs of everything made from them.', deal: (r) => [2 ** int(r, 0, 4) * 3 ** int(r, 0, 2) * pick(r, [5, 7, 2])],
  },
  {
    id: 'trig', name: 'Trig on one hand', group: 'jee', from: 'Classrooms everywhere', draw: 'trig', hook: 'Every exact sin and cos you need, on five fingers.', inputs: [{ label: 'Angle', min: 0, max: 90 }], start: [60], quiz: false, check: ([a]) => ([0, 30, 45, 60, 90].includes(a) ? null : 'The hand knows 0, 30, 45, 60 and 90 degrees'),
    work: ([a]) => { const i = [0, 30, 45, 60, 90].indexOf(a), v = ['0', '1/2', '√2/2', '√3/2', '1']; return { answer: `sin ${v[i]}, cos ${v[4 - i]}`, steps: [s('Hold up your left hand, palm facing you. From the little finger: 0°, 30°, 45°, 60°, 90°.'), s(`Fold the ${['little finger', 'ring finger', 'middle finger', 'index finger', 'thumb'][i]} for ${a}°.`, `${a}°`), s(`Sine: fingers below the fold, on the little-finger side. ${i}. Square root, over 2.`, `sin ${a}° = √${i}/2${i === 2 || i === 3 ? '' : ` = ${v[i]}`}`), s(`Cosine: fingers above the fold. ${4 - i}. Square root, over 2.`, `cos ${a}° = √${4 - i}/2${i === 2 || i === 1 ? '' : ` = ${v[4 - i]}`}`), s('Tangent is one over the other.', i === 4 ? 'tan 90° has no value' : `tan ${a}° = ${['0', '1/√3', '1', '√3'][i]}`)] }; },
    truth: ([a]) => { const n = (x: number) => (Math.abs(x) < 1e-9 ? '0' : Math.abs(x - 0.5) < 1e-9 ? '1/2' : Math.abs(x - Math.SQRT1_2) < 1e-9 ? '√2/2' : Math.abs(x - Math.sqrt(3) / 2) < 1e-9 ? '√3/2' : '1'); const t = (a * Math.PI) / 180; return `sin ${n(Math.sin(t))}, cos ${n(Math.cos(t))}`; }, ask: ([a]) => `sin and cos of ${a}°`, why: 'The squares of sine at these angles are 0, 1, 2, 3 and 4 quarters. The hand counts the quarters.', deal: (r) => [pick(r, [0, 30, 45, 60, 90])],
  },
  {
    id: 'zeros', name: 'Zeros at the end of n!', group: 'jee', from: 'Legendre', hook: '100! has 158 digits. How many zeros end it?', inputs: [{ label: 'n', min: 1, max: 1000000 }], start: [100],
    work: ([n]) => { const steps = [s('Every zero needs a 2 and a 5. There are plenty of 2s, so count the 5s.', `${n}!`)]; let q = n, t = 0; while (q >= 5) { const old = q; q = Math.floor(q / 5); t += q; steps.push(s(`${fmt(old)} ÷ 5 = ${fmt(q)}, ignoring what’s left over.`, fmt(t))); } if (t === 0) steps.push(s('No fives at all.', '0')); else steps.push(s('Add them up.', fmt(t))); return { steps, answer: fmt(t) }; },
    truth: ([n]) => { let t = 0; for (let p = 5; p <= n; p *= 5) t += Math.floor(n / p); return fmt(t); }, ask: ([n]) => `Zeros at the end of ${fmt(n)}!`, why: 'Multiples of 25 carry two fives and multiples of 125 carry three, so dividing again picks up the extras.', deal: (r) => [int(r, 10, 400)],
  },
  {
    id: 'hcf', name: 'HCF by swapping remainders', group: 'jee', from: 'Euclid, about 300 BC', hook: 'The oldest algorithm still in daily use.', inputs: two('First number', 'Second number', 9999999), start: [252, 105],
    work: ([a, b]) => { let x = Math.max(a, b), y = Math.min(a, b); const steps: Step[] = []; while (y) { steps.push(s(`${fmt(x)} ÷ ${fmt(y)} leaves ${fmt(x % y)}.`, `${fmt(y)}, ${fmt(x % y)}`)); [x, y] = [y, x % y]; } steps.push(s(`Nothing left, so the last divisor is the answer. (The LCM is ${fmt((a * b) / x)}.)`, fmt(x))); return { steps, answer: fmt(x) }; },
    truth: ([a, b]) => fmt(gcd(a, b)), ask: ([a, b]) => `HCF of ${fmt(a)} and ${fmt(b)}`, why: 'Anything that divides both numbers also divides the remainder, so swapping in the remainder loses nothing.', deal: (r) => { const g = int(r, 3, 24); return [g * int(r, 4, 25), g * int(r, 3, 19)]; },
  },
];

const FIB = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597];
const sortD = (n: number, w: number, up: boolean) => Number(pad(n, w).split('').sort((a, b) => (up ? +a - +b : +b - +a)).join(''));
const MAGIC: Trick[] = [
  {
    id: 'doomsday', name: 'Day of the week for any date', group: 'magic', from: 'John Conway’s Doomsday, with the Odd + 11 shortcut', hook: 'Tell a friend what day they were born.', inputs: [{ label: 'Day', min: 1, max: 31 }, { label: 'Month', min: 1, max: 12 }, { label: 'Year', min: 1800, max: 2199 }], start: [15, 8, 1947], quiz: false,
    check: ([d, m, y]) => (Number.isInteger(m) && m >= 1 && m <= 12 && d <= monthDays(m, y) ? null : 'That date doesn’t exist'),
    work: ([d, m, y]) => { const c = Math.floor(y / 100), anchor = ({ 18: 5, 19: 3, 20: 2, 21: 0 } as Record<number, number>)[c]; let t = y % 100; const steps = [s(`Years in the ${c}00s count from ${dayNames[anchor]}. Learn four: 1800s Friday, 1900s Wednesday, 2000s Tuesday, 2100s Sunday.`, dayNames[anchor])], a0 = t; if (t % 2) t += 11; const a1 = t; t /= 2; const a2 = t; if (t % 2) t += 11; const k = 7 - (t % 7), dd = (anchor + k) % 7; steps.push(s(`Take ${pad(a0, 2)}.${a0 % 2 ? ` Odd, so add 11: ${a1}.` : ' Even, leave it.'} Halve: ${a2}.${a2 % 2 ? ` Odd, so add 11: ${t}.` : ' Even, leave it.'}`, String(t)), s(`How far to the next multiple of 7? ${k % 7}. Count that many days on from ${dayNames[anchor]}: ${dayNames[dd]}. That’s the year’s doomsday.`, dayNames[dd])); const key = [leap(y) ? 4 : 3, leap(y) ? 29 : 28, 14, 4, 9, 6, 11, 8, 5, 10, 7, 12][m - 1], diff = d - key, ans = (((dd + diff) % 7) + 7) % 7; steps.push(s(`In ${MONTHS[m - 1]}, doomsday lands on the ${nth(key)}. ${[4, 6, 8, 10, 12].includes(m) ? 'Easy ones: 4/4, 6/6, 8/8, 10/10, 12/12.' : [5, 9, 7, 11].includes(m) ? 'Remember “9 to 5 at the 7-11”: 9/5, 5/9, 7/11, 11/7.' : m === 3 ? 'Pi Day.' : leap(y) ? 'It’s a leap year, so one later than usual.' : 'It’s not a leap year.'}`, `${key} ${MONTHS[m - 1]} = ${dayNames[dd]}`), s(diff === 0 ? 'That’s your date.' : `Your date is ${Math.abs(diff)} ${Math.abs(diff) === 1 ? 'day' : 'days'} ${diff > 0 ? 'later' : 'earlier'}. Throw away whole weeks: ${Math.abs(diff) % 7}.`, dayNames[ans])); return { steps, answer: dayNames[ans] }; },
    truth: ([d, m, y]) => { const t = new Date(Date.UTC(2000, m - 1, d)); t.setUTCFullYear(y, m - 1, d); return dayNames[t.getUTCDay()]; }, ask: ([d, m, y]) => `${d} ${MONTHS[m - 1] ?? ''} ${y}`, why: 'Conway noticed that easy dates like 4/4, 6/6 and 8/8 always share a weekday within a year. Find that one weekday and every date is a short count away.', deal: (r) => { const y = int(r, 1900, 2099), m = int(r, 1, 12); return [int(r, 1, monthDays(m, y)), m, y]; },
  },
  {
    id: 'kaprekar', name: 'The number that swallows all others', group: 'magic', from: 'D. R. Kaprekar, a schoolteacher in Deolali, India, 1949', hook: 'Start anywhere. You will end at 6174.', inputs: [{ label: 'Four digits', min: 1, max: 9998 }], start: [1459], quiz: false, check: ([n]) => (new Set(pad(n, 4)).size > 1 ? null : 'Use at least two different digits'),
    work: ([n]) => { let x = n; const steps: Step[] = [s('Sort the digits from big to small, then small to big. Subtract. Repeat.', pad(n, 4))]; for (let i = 0; i < 8 && x !== 6174; i++) { const a = sortD(x, 4, false), b = sortD(x, 4, true); x = a - b; steps.push(s(`${pad(a, 4)} − ${pad(b, 4)} = ${pad(x, 4)}`, pad(x, 4))); } steps.push(s('7641 − 1467 = 6174, for ever. You can’t get out.', '6174')); return { steps, answer: '6174' }; },
    truth: () => '6174', ask: ([n]) => pad(n, 4), why: 'Only one four-digit number is unchanged by the routine, and every start reaches it within seven rounds.', deal: (r) => { let n = 0; while (new Set(pad(n, 4)).size < 2) n = int(r, 1000, 9998); return [n]; },
  },
  {
    id: 'm1089', name: 'I already know your answer', group: 'magic', from: 'Old stage trick', hook: 'Write 1089 in an envelope before they choose.', inputs: [{ label: 'Three digits', min: 100, max: 999 }], start: [732], quiz: false, check: ([n]) => (Math.abs(Math.floor(n / 100) - (n % 10)) >= 2 ? null : 'The first and last digits must differ by at least 2'),
    work: ([n]) => { const rev = Number(pad(n, 3).split('').reverse().join('')), d = Math.abs(n - rev), r2 = Number(pad(d, 3).split('').reverse().join('')); return { answer: '1,089', steps: [s('Reverse it.', pad(rev, 3)), s(`Take the smaller from the bigger: ${Math.max(n, rev)} − ${Math.min(n, rev)}.`, pad(d, 3)), s('Reverse that too.', pad(r2, 3)), s(`Add them: ${d} + ${r2}.`, '1,089')] }; },
    truth: () => '1,089', ask: ([n]) => String(n), why: 'The subtraction always gives 99 times something from 2 to 9: 198, 297, 396… Add any of those to its reverse and you get 1089.', deal: (r) => { let n = 100; while (Math.abs(Math.floor(n / 100) - (n % 10)) < 2) n = int(r, 100, 999); return [n]; },
  },
  {
    id: 'cyclic', name: 'The number that spins', group: 'magic', from: '1 ÷ 7', hook: '142857 times 1 to 6 is itself, turned around.', inputs: [{ label: 'Times 1 to 7', min: 1, max: 7 }], start: [3], quiz: false,
    work: ([m]) => { const p = 142857 * m; return { answer: fmt(p), steps: m === 7 ? [s('Times 7 breaks the spell.', fmt(p))] : [s('Write 142857 in a circle.', '1 4 2 8 5 7'), s(`The answer has to end in the last digit of 7 × ${m} = ${7 * m}. So it ends in ${(7 * m) % 10}.`, `… ${(7 * m) % 10}`), s(`Start just after that ${(7 * m) % 10} and read round.`, fmt(p))] }; },
    truth: ([m]) => fmt(142857 * m), ask: ([m]) => `142,857 × ${m}`, why: '1/7 = 0.142857142857… and 2/7, 3/7 and the rest pass through the same remainders, just starting at a different place.', deal: (r) => [int(r, 1, 7)],
  },
  {
    id: 'miles', name: 'Miles to km with Fibonacci', group: 'magic', from: 'A happy accident', hook: '5 miles is 8 km. 8 miles is 13 km. See it?', inputs: [{ label: 'Miles', min: 1, max: 1500 }], start: [100], quiz: false, estimate: { real: ([n]) => n * 1.609344, within: 0.25 },
    work: ([n]) => { const parts: number[] = []; let x = n; for (let i = FIB.length - 2; i >= 0; i--) if (FIB[i] <= x) { parts.push(i); x -= FIB[i]; } const km = parts.reduce((t, i) => t + FIB[i + 1], 0); return { answer: `≈ ${fmt(km)} km`, steps: [s('Fibonacci: 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144… each is the last two added.'), s(`Split ${n} into those: ${parts.map((i) => FIB[i]).join(' + ')}.`, parts.map((i) => FIB[i]).join(' + ')), s('Swap each for the next one along.', parts.map((i) => FIB[i + 1]).join(' + ')), s('Add.', `≈ ${fmt(km)} km`)] }; },
    truth: ([n]) => String(n * 1.609344), ask: ([n]) => `${fmt(n)} miles in km`, why: 'Neighbouring Fibonacci numbers are about 1.618 apart, and a mile is 1.609 km. Pure luck.', deal: (r) => [int(r, 5, 200)],
  },
];

const MACHINES: Trick[] = [
  {
    id: 'bones', name: 'Napier’s bones', group: 'machines', from: 'John Napier, Scotland, 1617', draw: 'bones', hook: 'Lay out number rods and read the product off a row.', inputs: [{ label: 'Number', min: 1, max: 99999 }, { label: 'Times 2 to 9', min: 2, max: 9 }], start: [425, 6],
    work: ([n, m]) => { const d = digits(n), prods = d.map((x) => x * m); let c = 0, out = ''; const steps = [s(`Lay down the bones for ${d.join(', ')}. Each is that number’s times table.`), s(`Find row ${m}. Tens sit above the slash, ones below.`)]; const cells = Array.from({ length: d.length + 1 }, (_, k) => { const right = d.length - 1 - k; return (right >= 0 ? prods[right] % 10 : 0) + (right + 1 < d.length ? Math.floor(prods[right + 1] / 10) : 0); }); cells.forEach((v, k) => { const t = v + c; if (k === cells.length - 1) { if (t) { out = t + out; steps.push(s(`Front corner: ${t}.`, out)); } } else { out = (t % 10) + out; steps.push(s(`Add the slanted pair: ${v}${c ? ` + ${c} carried = ${t}` : ''}.`, out)); } c = Math.floor(t / 10); }); return { steps, answer: product([n, m]) }; },
    truth: product, ask: times, why: 'It’s lattice multiplication cut into strips, so nobody had to know their tables.', deal: (r) => [int(r, 12, 9999), int(r, 2, 9)],
  },
  {
    id: 'genaille', name: 'Genaille’s rods', group: 'machines', from: 'Henri Genaille and Édouard Lucas, France, late 1800s', draw: 'genaille', hook: 'Napier’s bones with the carrying built in. Follow the arrows.', inputs: [{ label: 'Number', min: 1, max: 99999 }, { label: 'Times 2 to 9', min: 2, max: 9 }], start: [52749, 4],
    work: ([n, m]) => { const d = digits(n).reverse(); let c = 0, out = ''; const steps = [s(`Stand the rods for ${n} side by side and look at row ${m}.`), s('Start at the top number on the right-hand rod.')]; d.forEach((x) => { const v = x * m + c; out = (v % 10) + out; c = Math.floor(v / 10); steps.push(s(`Read ${v % 10}. The arrow sends you to line ${c} on the next rod.`, out)); }); if (c) { out = c + out; steps.push(s(`The last arrow lands on ${c}.`, out)); } return { steps, answer: product([n, m]) }; },
    truth: product, ask: times, why: 'Every rod lists what it shows for each possible carry coming in. The arrow points at the carry going out, so you never add anything.', deal: (r) => [int(r, 100, 99999), int(r, 2, 9)],
  },
  {
    id: 'slide', name: 'Slide rule', group: 'machines', from: 'William Oughtred, about 1622. It went to the Moon', draw: 'slide', hook: 'Two rulers that multiply when you slide them.', inputs: [{ label: 'First number', min: 1, max: 9.99 }, { label: 'Second number', min: 1, max: 9.99 }], start: [2, 3], quiz: false, estimate: { real: ([a, b]) => a * b, within: 0.006 },
    work: ([a, b]) => { const p = a * b, over = p >= 10; return { answer: `≈ ${Number(p.toPrecision(3))}`, steps: [s('The bottom ruler (D) stays put. The top one (C) slides. Both are marked so distance means multiplying.'), s(over ? `Slide until the 10 on C sits over ${a} on D. (From the 1 end, ${b} would run off the rule.)` : `Slide until the 1 on C sits over ${a} on D.`, `C ${over ? 10 : 1} over D ${a}`), s(`Find ${b} on C. Look straight down at D.`, String(Number((over ? p / 10 : p).toPrecision(3)))), s(over ? 'You used the 10 end, so move the point one place.' : 'That’s the product.', `≈ ${Number(p.toPrecision(3))}`)] }; },
    truth: ([a, b]) => String(a * b), ask: ([a, b]) => `${a} × ${b}`, why: 'The marks are spaced by logarithms. Adding two lengths adds two logs, and adding logs multiplies the numbers.', deal: (r) => [tidy(int(r, 11, 90) / 10), tidy(int(r, 11, 90) / 10)],
  },
  {
    id: 'rods', name: 'Counting rods', group: 'machines', from: 'China, over 2,000 years ago', draw: 'rods', hook: 'Write any number with sticks, like a Han dynasty clerk.', inputs: [{ label: 'Number', min: 0, max: 999999 }], start: [60390], quiz: false,
    work: ([n]) => { const d = digits(n); return { answer: fmt(n), steps: [s('One stick for each unit, up to five.'), s('From 6 to 9, one stick laid across the others stands for 5.'), s('Ones stand upright, tens lie flat, hundreds stand again. Turning them stops neighbours running together.'), s(d.includes(0) ? 'Zero is an empty space.' : 'Zero would be an empty space.', fmt(n))] }; },
    truth: ([n]) => fmt(n), ask: ([n]) => fmt(n), why: 'It’s a true place-value system: the same shape means 3, 300 or 30,000 depending on where it lies. An old text says “ones stand, tens lie down”.', deal: (r) => [int(r, 100, 99999)],
  },
  {
    id: 'count', name: 'Count to 99 on your hands', group: 'machines', from: 'Chisanbop, Korea, 1940s', draw: 'count', hook: 'Your hands are already an abacus.', inputs: [{ label: 'Number', min: 0, max: 99 }], start: [36], quiz: false,
    work: ([n]) => { const t = Math.floor(n / 10), u = n % 10, say = (x: number, k: number) => (x === 0 ? 'nothing' : [x >= 5 ? `thumb (${5 * k})` : '', x % 5 ? `${plural(x % 5, 'finger')} (${(x % 5) * k})` : ''].filter(Boolean).join(' and ')); return { answer: String(n), steps: [s('Right hand is ones: each finger 1, the thumb 5. Left hand is tens: each finger 10, the thumb 50.'), s(`Right hand presses ${say(u, 1)}.`, String(u)), s(`Left hand presses ${say(t, 10)}.`, String(n))] }; },
    truth: ([n]) => String(n), ask: ([n]) => `Show ${n}`, why: 'A thumb worth five and four fingers worth one is exactly one rod of a Japanese abacus.', deal: (r) => [int(r, 1, 99)],
  },
];

export const TRICKS: Trick[] = [...MULTIPLY, ...SQUARES, ...ADD, ...DIVIDE, ...PERCENT, ...JEE, ...MAGIC, ...MACHINES];
export const trickById = (id: string) => TRICKS.find((t) => t.id === id);
/** Why these inputs can't be used, or null when they can. */
export function problem(t: Trick, a: number[]): string | null {
  for (let i = 0; i < t.inputs.length; i++) {
    const { label, min, max } = t.inputs[i], v = a[i];
    if (!Number.isFinite(v)) return `Fill in “${label}”`;
    if (v < min || v > max) return `“${label}” can be ${fmt(min)} to ${fmt(max)}`;
    if (!Number.isInteger(v) && !['smallx', 'slide', 'pswap', 'rule72'].includes(t.id) && t.group !== 'percent') return 'This one needs whole numbers';
  }
  return t.check?.(a) ?? null;
}
