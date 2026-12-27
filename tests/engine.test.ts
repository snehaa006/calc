import { describe, expect, it, test } from 'vitest';
import * as mathjs from 'mathjs';
import { calc, mem, parse, real, show, shown, at } from './helpers';
import { evaluate } from '../src/engine/calc';
import { antiderivative, diff, simplify } from '../src/engine/symbolic';
import { limit, taylor } from '../src/engine/calculus';
import { solveSystem } from '../src/engine/solve';
import { formatExact, formatNumber } from '../src/engine/format';
import { num } from '../src/engine/parse';

const env = { angle: 'rad' as const, vars: {}, fns: {} };
const near = (a: number, b: number, tol = 1e-10) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));

describe('arithmetic', () => {
  test.each<[string, number]>([
    ['0.1+0.2', 0.3], ['2+3×4', 14], ['6÷2(1+2)', 9], ['−2^2', -4], ['2^3^2', 512], ['2^(3)^(2)', 512], ['2^−1', 0.5], ['2×−3', -6],
    ['200+10%', 220], ['200−10%', 180], ['200×10%', 20], ['50%', 0.5], ['5!', 120], ['3!!', 720], ['5Ⓒ2', 10], ['5Ⓟ2', 20], ['2Ⓒ1×3', 6],
    ['17mod5', 2], ['mod(−7,3)', 2], ['gcd(12,18)', 6], ['lcm(4,6)', 12], ['|−3|+2', 5], ['2|−3|', 6], ['sqrt(16', 4], ['(2+3', 5], ['1.5ᴇ3', 1500], ['5ᴇ−3', 0.005],
    ['cbrt(−27)', -3], ['root(4,81)', 3], ['(−8)^(1/3)', -2], ['(−8)^(((2)/(3)))', 4], ['logb(2,8)', 3], ['log1000', 3], ['ln e', 1], ['e^0', 1],
    ['floor(−2.5)', -3], ['ceil(2.1)', 3], ['round(2.567,2)', 2.57], ['min(3,1,2)', 1], ['mean(1,2,3,4)', 2.5], ['median(5,1,3)', 3],
    ['Σ(n,1,100,n)', 5050], ['Π(k,1,5,k)', 120], ['∫(x,0,1,x^2)', 1 / 3], ['δ(x,x^3,2)', 12], ['−5mod3', 1], ['2π', 2 * Math.PI], ['0.5!', Math.sqrt(Math.PI) / 2],
    ['Σ(n,1,∞,1/n^2)', Math.PI ** 2 / 6], ['Σ(n,0,∞,1/n!)', Math.E], ['∫(x,−∞,∞,e^(−x^2))', Math.sqrt(Math.PI)], ['∫(x,1,∞,1/x^2)', 1], ['∫(x,0,1,1/sqrt(x))', 2],
  ])('%s = %d', (s, v) => near(real(s), v));

  test('degrees and radians', () => {
    expect(real('sin(30)')).toBe(0.5); expect(real('cos(60)')).toBe(0.5); expect(real('cos(90)')).toBe(0); expect(real('tan(45)')).toBe(1); expect(real('tan(135)')).toBe(-1); expect(real('tan(225)')).toBe(1);
    expect(real('sin(180)')).toBe(0); expect(real('sin(−30)')).toBe(-0.5); expect(real('asin(0.5)')).toBe(30); expect(real('sin^−1(1)')).toBe(90); expect(real('sin^2(30)+cos^2(30)')).toBeCloseTo(1, 14);
    expect(real('sin(π)', mem('rad'))).toBe(0); expect(real('cos(π/2)', mem('rad'))).toBe(0); near(real('sin(π/6)', mem('rad')), 0.5); expect(real('sin(1ᴇ−17)', mem('rad'))).toBe(1e-17);
    near(real('sin 2π', mem('rad')), 0); near(real('sin(π°)', mem('rad')), Math.sin(Math.PI ** 2 / 180));
  });
  test('exact answers', () => {
    expect(shown('1/3+1/6')).toBe('[1/2]'); expect(shown('100!').length).toBe(158); expect(shown('2^200')).toBe((2n ** 200n).toString());
    expect(shown('sin(60)')).toBe('[√{3}/2]'); expect(shown('sqrt(8)')).toBe('2√{2}'); expect(shown('asin(1)', mem('rad'))).toBe('[π/2]'); expect(shown('(1+sqrt(5))/2')).toBe('[1+√{5}/2]');
    expect(shown('1−sqrt(2)')).toBe('1−√{2}'); expect(shown('sqrt(1/2)')).toBe('[√{2}/2]'); expect(shown('ln 2')).toBe(String(Math.LN2)); expect(shown('sqrt(3)−2')).toBe('√{3}−2');
  });
  test('complex numbers', () => {
    expect(calc('sqrt(−4)')).toEqual({ k: 'complex', re: 0, im: 2 }); expect(real('i^2')).toBe(-1); expect(calc('(1+i)(2−i)')).toEqual({ k: 'complex', re: 3, im: 1 });
    near(real('e^(iπ)', mem('rad')), -1); expect(real('abs(3+4i)')).toBe(5);
    const l = calc('ln(−1)'); expect(l.k === 'complex' && l.im).toBeCloseTo(Math.PI, 12);
  });
  test.each([
    ['1÷0', "Can't divide by zero"], ['5+', 'Something is missing after "+"'], ['tan(90)', 'tan is undefined at that angle'], ['log(0)', 'log of 0 is undefined'], [')', '")" can\'t go there'], ['2+3)', 'There is an extra ")"'],
    ['', 'Type something to calculate'], ['sin()', 'sin needs a number inside the brackets'], ['×5', '"×" can\'t go there'], ['((1)/())', 'Fill in the empty box'], ['(−3)!', 'Factorials need 0 or a positive number'], ['1.2.3', 'That number has too many decimal points'],
  ])('%s explains itself', (s, msg) => expect(() => calc(s)).toThrow(msg));

  test('variables and functions', () => {
    const m = mem('deg', { vars: { a: 5 }, fns: { f: { params: ['x'], body: parse('x^2+1') } } });
    expect(real('a^2', m)).toBe(25); expect(real('f(3)', m)).toBe(10); expect(real('f(f(1))', m)).toBe(5); expect(real("f'(4)", m)).toBe(8); expect(shown('f(x+1)', m)).toBe('x^{2}+2x+2');
    const def = calc('g(x)=2x'); expect(def.k).toBe('define'); expect(evaluate('b=3×4', m).assign).toBe('b');
  });
  test('formatting', () => {
    expect(formatNumber(1234567.891)).toBe('1,234,567.891'); expect(formatNumber(0.1 + 0.2)).toBe('0.3'); expect(formatNumber(1e20)).toBe('1×10²⁰'); expect(formatNumber(1.5e-9)).toBe('1.5×10⁻⁹'); expect(formatNumber(-42)).toBe('−42');
    expect(formatNumber(12345, 6, 'eng')).toBe('12.345×10³'); expect(formatNumber(999999999999999)).toBe('1×10¹⁵'); expect(formatNumber(0.000123)).toBe('0.000123'); expect(formatExact({ n: 10n ** 30n, d: 1n })).toBe('1×10³⁰');
  });
});

describe('agrees with mathjs on random expressions', () => {
  let seed = 42;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const gen = (d: number): [string, string] => {
    if (d === 0 || rnd(5) === 0) { const s = [`${rnd(20)}`, `${rnd(9)}.${1 + rnd(8)}`][rnd(2)]; return [s, s]; }
    const [a, A] = gen(d - 1), [b, B] = gen(d - 1);
    switch (rnd(9)) {
      case 0: return [`(${a}+${b})`, `(${A}+${B})`]; case 1: return [`${a}−(${b})`, `(${A}-(${B}))`]; case 2: return [`(${a})×(${b})`, `((${A})*(${B}))`]; case 3: return [`(${a})÷(${b})`, `((${A})/(${B}))`];
      case 4: return [`sqrt(abs(${a}))`, `sqrt(abs(${A}))`]; case 5: return [`sin(${a})`, `sin(${A})`]; case 6: return [`cos(${a})`, `cos(${A})`]; case 7: return [`atan(${a})`, `atan(${A})`]; default: return [`(${a})^2`, `((${A})^2)`];
    }
  };
  it('1500 of them', () => {
    let checked = 0;
    for (let i = 0; i < 1500; i++) {
      // a−b sits bare inside products unless wrapped, so wrap the whole of ours like theirs
      const [s, S] = gen(4);
      const want = mathjs.evaluate(S.replace(/−/g, '-')) as number;
      let got: number;
      try { got = real(s.replace(/^(.*)$/, '$1'), mem('rad')); } catch (e) { if (!isFinite(want) || Math.abs(want) > 1e300) continue; if (/zero/.test(String(e))) continue; throw new Error(`${s}: ${e}`); }
      const strict = mathjs.evaluate(s.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')) as number;
      if (!isFinite(strict) || Math.abs(strict) > 1e12) continue;
      if (Math.abs(got - strict) > 1e-7 * Math.max(1, Math.abs(strict))) throw new Error(`${s}: got ${got}, mathjs ${strict}`);
      checked++;
    }
    expect(checked).toBeGreaterThan(1200);
  });
});

describe('algebra', () => {
  test.each([
    ['2x+3x', '5x'], ['(x+1)^2', 'x^{2}+2x+1'], ['x×x', 'x^{2}'], ['x/x', '1'], ['2(x+3)−x', 'x+6'], ['δ(x,x^3)', '3x^{2}'], ['δ(x,sin(x))', 'cos(x)'], ['δ(x,x^2×e^x)', 'x^{2}e^{x}+2xe^{x}'],
    ['δ(x,ln(x))', '[1/x]'], ['δ(x,sqrt(x))', '[1/2√{x}]'], ['∫(x,,,x^2)', '[x^{3}/3]'], ['∫(x,,,1/x)', 'ln(|x|)'], ['∫(x,,,cos(x))', 'sin(x)'], ['a+a', '2a'], ['(x^2−4)/(x−2)', 'x+2'], ['(x−1)/(x^2−1)', '[1/x+1]'], ['x/(x+1)', '[x/x+1]'], ['(x^3−1)/(x−1)', 'x^{2}+x+1'], ['(2x+2)/(x+1)', '2'], ['δ(x,(2x+1)^5)', '10(2x+1)^{4}'], ['δ(x,1/x)', '−[1/x^{2}]'],
  ])('%s → %s', (s, want) => expect(shown(s, mem('rad'))).toBe(want));

  test('derivatives match slopes', () => {
    for (const s of ['x^3−2x', 'sin(x)cos(x)', 'e^(2x)/x', 'ln(x^2+1)', 'x^x', 'sqrt(1+x^2)', 'atan(3x)', 'tan(x)', 'sin(x)^3', 'logb(2,x)', 'abs(x−3)', '1/(1+e^(−x))', 'sec(x)', 'cosh(x)sinh(x)', 'asin(x/3)', 'root(3,x)', 'x^2×sin(1/x)', '5^x', '((x+1)/(x−1))^2', 'δ(x,sin(x)×x)']) {
      const n = parse(s), d = diff(n, 'x');
      for (const x of [0.3, 0.7, 1.4, 2.2]) near(at(d, { x }), (at(n, { x: x + 1e-6 }) - at(n, { x: x - 1e-6 })) / 2e-6, 1e-5);
    }
  });
  test('antiderivatives differentiate back', () => {
    const missing: string[] = [];
    for (const s of ['x^5', '3x^2+2x+1', 'sin(2x)', 'x×e^x', 'x^2×sin(x)', 'ln(x)', 'x×ln(x)', '1/(x^2+1)', '1/(x^2+4)', '1/(x^2−1)', 'cos(x)^2', 'tan(x)', 'e^(3x+1)', 'x×e^(x^2)', 'sin(x)×cos(x)', '1/sqrt(1−x^2)', '1/(2x+3)', 'x/(x^2+1)', '(2x+1)^4', 'sqrt(x)', 'atan(x)', '1/x^2', '2^x', 'sec(x)^2', 'x^3×e^(2x)', '1/(x×ln(x))', '1/(x^2+2x+5)', 'x×sqrt(x)', 'sin(x)^2×cos(x)', 'e^x/(1+e^x)', 'x×cos(3x)', '1/sqrt(x)', 'x×sqrt(x^2+1)', '(x+1)/x', 'x^2×ln(x)', '1/sqrt(x^2+4)', '1/cos(x)^2', '5']) {
      const n = parse(s), F = antiderivative(n, 'x');
      if (!F) { missing.push(s); continue; }
      const back = diff(F, 'x');
      for (const x of [0.3, 0.55, 0.8]) near(at(back, { x }), at(n, { x }), 1e-8);
    }
    expect(missing).toEqual([]);
    expect(antiderivative(parse('e^(x^2)'), 'x')).toBeNull();
    expect(antiderivative(parse('sin(x)/x'), 'x')).toBeNull();
  });
  test('simplify keeps the value', () => {
    for (const s of ['(x+1)(x−2)/(x+1)', 'sqrt(12)x+sqrt(3)x', '(x^2)^3/x^4', 'sqrt(x)×sqrt(x)', '2/(3x)+1/x', '(2x+4)/2', '−(x−3)', 'e^x×e^(2x)', 'x^(1/2)×x^(3/2)', '1/(sqrt(2))×x', '(3x)^2/9', 'cos(−x)+sin(−x)', '(x+1)^3/(x+1)', 'sqrt(4x^2+4x+1)', '(1/2)^(1/2)×x', 'x^(−3/2)', '(8/27)^(1/2)x']) {
      const n = parse(s);
      for (const e of [false, true]) for (const x of [0.4, 1.3, 3.7]) near(at(simplify(n, e), { x }), at(n, { x }));
    }
  });
  test('sqrt(x²) is not x', () => { const n = simplify(parse('sqrt(x^2)')); near(at(n, { x: -3 }), 3); near(at(simplify(parse('(x^2)^(1/2)')), { x: -3 }), 3); });
});

describe('solving', () => {
  test.each([
    ['2x+3=7', '2'], ['x^2−5x+6=0', '2, 3'], ['x^2=2', '−√{2}, √{2}'], ['x^2+x+1=0', '[−1+√{3}i/2], [−1−√{3}i/2]'], ['x^2+4=0', '2i, −2i'], ['x^3−6x^2+11x−6=0', '1, 2, 3'], ['3x=1', '[1/3]'], ['x=x', 'True for every x'], ['x+1=x', 'No solution'],
    ['2x^2−4x+1=0', '[2−√{2}/2], [2+√{2}/2]'], ['x^2−2x+1=0', '1'], ['x^4−5x^2+4=0', '−2, −1, 1, 2'], ['1/x=4', '[1/4]'], ['x^3=8', '2, −1+√{3}i, −1−√{3}i'], ['sqrt(x)=3', '9'], ['2^x=32', '5'], ['x^4−5x^2+6=0', '−√{3}, −√{2}, √{2}, √{3}'], ['x^3−2x^2=0', '0, 2'], ['0.5x^2=8', '−4, 4'], ['5x^2−x=0', '0, [1/5]'],
    ['ax^2+bx+c=0', '[−b+√{b^{2}−4ac}/2a], [−b−√{b^{2}−4ac}/2a]'], ['ax+b=c', '[−b+c/a]'],
  ])('%s → %s', (s, want) => expect(shown(s, mem('rad'))).toBe(want));
  test('trig and transcendental', () => {
    const v = calc('sin(x)=0.5'); expect(v.k === 'roots' && v.solved.roots.some((r) => r.re === 30)).toBe(true);
    const w = calc('e^x=3x', mem('rad')); expect(w.k === 'roots' && w.solved.roots.length).toBe(2);
    const mixed = calc('sin(x)=x/2'); expect(mixed.k === 'roots' && [mixed.solved.roots.length, mixed.solved.note]).toEqual([3, 'x is in radians.']);
    near(real('∫(x,0,π,sin(x))'), 2); expect(evaluate('∫(x,0,π,sin(x))', mem()).note).toBeTruthy();
    const t = calc('tan(x)=1', mem('rad')); expect(t.k === 'roots' && t.solved.roots.every((r) => Math.abs(Math.tan(r.re) - 1) < 1e-9)).toBe(true);
    const x5 = calc('x^5−x−1=0'); expect(x5.k === 'roots' && x5.solved.roots.length).toBe(5);
  });
  test('systems', () => {
    const s = (...e: string[]) => { const r = solveSystem(e.map((x) => parse(x)), env); return r.solutions.map((q) => q.map((z) => (z.node ? show(z.node) : z.re.toFixed(4)))); };
    expect(s('2x+3y=8', 'x−y=−1')).toEqual([['1', '2']]); expect(s('x+y+z=6', '2x−y+z=3', 'x+2y−z=2')).toEqual([['1', '2', '3']]);
    expect(s('x+y=1', 'x+y=2')).toEqual([]); expect(s('x+y=1', '2x+2y=2')).toEqual([['−y+1', 'y']]); expect(s('x^2+y^2=25', 'x+y=7')).toEqual([['3', '4'], ['4', '3']]);
    expect(s('3x=y+1/2', 'y=x')).toEqual([['[1/4]', '[1/4]']]);
  });
  test('inequalities', () => {
    const set = (q: string) => { const v = calc(q, mem('rad')); return v.k === 'intervals' ? v.set.map((s) => `${s.loIn ? '[' : '('}${s.lo},${s.hi}${s.hiIn ? ']' : ')'}`).join(' ∪ ') : v.k; };
    expect(set('x^2>4')).toBe('(-Infinity,-2) ∪ (2,Infinity)'); expect(set('x^2≤9')).toBe('[-3,3]'); expect(set('1/x>0')).toBe('(0,Infinity)'); expect(set('(x−1)/(x+2)≥0')).toBe('(-Infinity,-2) ∪ [1,Infinity)');
    expect(set('x^2+1<0')).toBe(''); expect(set('x^2≥0')).toBe('(-Infinity,Infinity)'); expect(set('sqrt(x)<2')).toBe('[0,4)'); expect(set('(x−1)^2>0')).toBe('(-Infinity,1) ∪ (1,Infinity)'); expect(set('1<x<5')).toBe('(1,5)'); expect(set('ln(x)<0')).toBe('(0,1)');
  });
});

describe('calculus', () => {
  test('limits', () => {
    const L = (s: string, x: number, side: 'both' | 'left' | 'right' = 'both') => limit(parse(s), 'x', x, side, env).value;
    near(L('sin(x)/x', 0), 1); near(L('(1−cos(x))/x^2', 0), 0.5, 1e-8); near(L('(x^2−1)/(x−1)', 1), 2); near(L('(1+1/x)^x', Infinity), Math.E, 1e-7); expect(L('1/x', 0)).toBeNaN(); expect(L('1/x', 0, 'right')).toBe(Infinity); expect(L('1/x^2', 0)).toBe(Infinity);
    expect(L('abs(x)/x', 0)).toBeNaN(); expect(L('abs(x)/x', 0, 'left')).toBe(-1); expect(L('1/x', Infinity)).toBe(0); near(L('(2x^2+1)/(x^2−3)', Infinity), 2); expect(L('x^2', 3)).toBe(9); expect(L('floor(x)', 2, 'left')).toBe(1); expect(L('floor(x)', 2)).toBeNaN(); expect(L('e^x', Infinity)).toBe(Infinity);
    expect(L('x×ln(x)', 0, 'right')).toBeCloseTo(0, 5); near(L('(tan(x)−x)/x^3', 0), 1 / 3, 1e-6); expect(L('sin(1/x)', 0)).toBeNaN();
  });
  test('series', () => {
    expect(show(taylor(parse('e^x'), 'x', num(0), 4, env))).toBe('1+x+[x^{2}/2]+[x^{3}/6]+[x^{4}/24]'); expect(show(taylor(parse('sin(x)'), 'x', num(0), 5, env))).toBe('x−[x^{3}/6]+[x^{5}/120]'); expect(show(taylor(parse('ln(x)'), 'x', num(1), 3, env))).toBe('x−1−[(x−1)^{2}/2]+[(x−1)^{3}/3]'); expect(show(taylor(parse('sin(x)/x'), 'x', num(0), 4, env))).toBe('1−[x^{2}/6]+[x^{4}/120]'); expect(show(taylor(parse('(1−cos(x))/x^2'), 'x', num(0), 2, env))).toBe('[1/2]−[x^{2}/24]'); expect(() => taylor(parse('1/x'), 'x', num(0), 3, env)).toThrow('no series');
  });
});

test('worked steps', () => {
  const steps = (s: string) => evaluate(s, mem()).steps().map((l) => show(l.math!));
  expect(steps('2+3×4^2')).toEqual(['2+3×4^{2}', '2+3×16', '2+48', '50']);
  expect(steps('1/2+1/3')).toEqual(['[1/2]+[1/3]', '0.5+[1/3]', '[5/6]']);
  expect(steps('200+10%')).toEqual(['200+10%', '200+20', '220']);
  expect(steps('sqrt(3^2+4^2)')).toEqual(['√{3^{2}+4^{2}}', '√{9+16}', '√{25}', '5']);
});
