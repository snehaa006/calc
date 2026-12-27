import { describe, expect, test } from 'vitest';
import { frac, fnum, fromDecimal } from '../src/engine/exact';
import * as M from '../src/engine/matrix';
import * as S from '../src/engine/stats';
import { BASES, CATEGORIES, compound, convert, emi, parseBase, showBase, sip } from '../src/engine/units';
import { draw, marks, readItems, View, Size } from '../src/engine/graph';

const m = (r: number[][]) => r.map((x) => x.map((v) => fromDecimal(String(Math.abs(v)))!).map((f, i) => (x[i] < 0 ? { n: -f.n, d: f.d } : f)));
const n = (a: M.Matrix) => a.map((r) => r.map(fnum));

test('matrices', () => {
  const A = m([[1, 2], [3, 4]]), B = m([[0, 1], [1, 0]]);
  expect(n(M.multiply(A, B))).toEqual([[2, 1], [4, 3]]); expect(fnum(M.determinant(A))).toBe(-2); expect(n(M.inverse(A))).toEqual([[-2, 1], [1.5, -0.5]]); expect(n(M.power(A, 3))).toEqual([[37, 54], [81, 118]]);
  expect(n(M.multiply(A, M.inverse(A)))).toEqual([[1, 0], [0, 1]]); expect(M.rank(m([[1, 2], [2, 4]]))).toBe(1); expect(() => M.inverse(m([[1, 2], [2, 4]]))).toThrow('determinant is 0'); expect(n(M.transpose(m([[1, 2, 3]])))).toEqual([[1], [2], [3]]);
  expect(M.eigenvalues(m([[2, 0], [0, 3]])).map((e) => e.re)).toEqual([3, 2]); expect(M.eigenvalues(m([[0, -1], [1, 0]])).map((e) => [Math.round(e.re), Math.round(e.im)])).toEqual([[0, 1], [0, -1]]);
  expect(M.eigenvalues(m([[2, 1, 0], [1, 2, 0], [0, 0, 3]])).map((e) => +e.re.toFixed(5))).toEqual([3, 3, 1]); expect(fnum(M.determinant(m([[2, -1, 0], [1, 3, 2], [0, 5, -4]])))).toBe(-48); expect(() => M.add(A, m([[1]]))).toThrow('same size');
});

test('statistics', () => {
  const s = S.summarize([2, 4, 4, 4, 5, 5, 7, 9]);
  expect([s.mean, s.median, s.sdPop, s.q1, s.q3, s.mode]).toEqual([5, 4.5, 2, 4, 6, [4]]); expect(s.sdSample).toBeCloseTo(2.13809, 5); expect(S.summarize([1, 2, 3]).mode).toEqual([]);
  const f = S.regress([1, 2, 3, 4], [3, 5, 7, 9], 'linear'); expect(f.coef[0]).toBeCloseTo(1, 9); expect(f.coef[1]).toBeCloseTo(2, 9); expect(f.r).toBeCloseTo(1, 9);
  expect(S.regress([0, 1, 2, 3], [1, 2, 5, 10], 'quadratic').coef.map((c) => Math.round(c * 1e6) / 1e6 + 0)).toEqual([1, 0, 1]); expect(S.regress([0, 1, 2], [2, 6, 18], 'exponential').coef[1]).toBeCloseTo(3, 9); expect(S.regress([1, 2, 4], [3, 12, 48], 'power').coef[1]).toBeCloseTo(2, 9);
  expect(S.normalCdf(1.96)).toBeCloseTo(0.9750021, 7); expect(S.normalInverse(0.975)).toBeCloseTo(1.959964, 6); expect(S.normalCdf(-3)).toBeCloseTo(0.001349898, 9); expect(S.normalCdf(4)).toBeCloseTo(0.999968329, 9); expect(S.binomialPmf(3, 10, 0.5)).toBeCloseTo(0.1171875, 10); expect(S.binomialCdf(3, 10, 0.5)).toBeCloseTo(0.171875, 10); expect(S.poissonCdf(2, 3)).toBeCloseTo(0.4231901, 7);
});

test('units, bases, money', () => {
  const c = (cat: string, x: number, a: string, b: string) => { const k = CATEGORIES.find((q) => q.id === cat)!; return convert(x, k.units.find((q) => q.id === a)!, k.units.find((q) => q.id === b)!); };
  expect(c('length', 1, 'km', 'm')).toBe(1000); expect(c('length', 1, 'mi', 'km')).toBe(1.609344); expect(c('temp', 100, '°C', '°F')).toBe(212); expect(c('temp', -40, '°F', '°C')).toBe(-40); expect(c('temp', 0, '°C', 'K')).toBe(273.15); expect(c('mass', 1, 'kg', 'lb')).toBeCloseTo(2.2046226, 6); expect(c('area', 1, 'acre', 'ft²')).toBeCloseTo(43560, 6); expect(c('angle', 180, '°', 'rad')).toBeCloseTo(Math.PI, 11);
  for (const k of CATEGORIES) { expect(new Set(k.units.map((q) => q.id)).size).toBe(k.units.length); for (const s of k.start) expect(k.units.some((q) => q.id === s), `${k.id} ${s}`).toBe(true); }
  expect(parseBase('FF', 16)).toBe(255n); expect(parseBase('102', 2)).toBeNull(); expect(showBase(255n, 2)).toBe('1111 1111'); expect(showBase(-255n, 16)).toBe('−FF'); expect(BASES.length).toBe(4);
  expect(emi(1000000, 8.5, 240)).toBeCloseTo(8678.23, 1); expect(compound(1000, 10, 2, 1)).toBeCloseTo(1210, 6); expect(sip(1000, 12, 1)).toBeCloseTo(12809.33, 1); expect(emi(1200, 0, 12)).toBe(100); expect(fnum(frac(1, 2))).toBe(0.5);
});

describe('graphing', () => {
  const v: View = { cx: 0, cy: 0, scale: 20 }, s: Size = { w: 400, h: 400 };
  const one = (t: string, sl = {}) => readItems([t], sl).items[0];
  test('reads every kind of line', () => {
    const kinds = { 'y=x^2': 'y', 'x^2': 'y', 'x=y^2': 'x', 'r=2sin(θ)': 'polar', '(1,2)': 'point', '(cos(t),sin(t))': 'param', 'x^2+y^2=25': 'implicit', 'y>x': 'y', '2+3': 'value', 'a=3': 'slider', 'f(x)=x^3': 'y', 'x=3': 'x', 'y=3': 'y', 'r=3': 'polar', '1<y<3': 'implicit', 'x+y<1': 'implicit', '': 'none', 'y=x{x>0}': 'y', 'x^2=y': 'y', 'r^2=4': 'implicit' };
    for (const [t, k] of Object.entries(kinds)) { const it = one(t); expect(it.error, t).toBeUndefined(); expect(`${t}: ${it.plot.kind}`).toBe(`${t}: ${k}`); }
    expect(one('y=ax+b').missing).toEqual(['a', 'b']); expect(one('y=ax', { a: 2 }).plot.kind).toBe('y'); expect(one('y=').error).toBeTruthy(); expect(one('xy+2').error).toBe('Add an = sign, like y = 2x');
    const two = readItems(['y=f(x)+a', 'f(x)=x^2', 'a=b+1', 'b=2'], {}); expect(two.items.every((i) => !i.error && !i.missing)).toBe(true); const p = two.items[0].plot; expect(p.kind === 'y' && p.f({ x: 2 })).toBe(7);
    const t = one('(t,t^2){0<t<2}').plot; expect(t.kind === 'param' && [t.lo, t.hi]).toEqual([0, 2]);
  });
  test('draws without false joins', () => {
    const paths = (t: string) => draw(one(t).plot, v, s)!.line.split('M').length - 1;
    expect(paths('y=x^2')).toBe(1); expect(paths('y=1/x')).toBe(2); expect(paths('y=tan(x)')).toBeGreaterThanOrEqual(6); expect(paths('y=floor(x)')).toBeGreaterThanOrEqual(18); expect(paths('y=100x')).toBe(1); expect(paths('y=sqrt(x)')).toBe(1); expect(paths('y=x^3')).toBe(1);
    expect(draw(one('y=sqrt(x)').plot, v, s)!.line.startsWith('M200 200')).toBe(true); expect(draw(one('y<x').plot, v, s)!.dashed).toBe(true); expect(draw(one('y≥x').plot, v, s)!.fill).toBeTruthy();
  });
  test('circles are round', () => {
    const d = draw(one('x^2+y^2=25').plot, v, s)!.line; const pts = d.split(/[ML]/).filter(Boolean).map((q) => q.split(' ').map(Number));
    expect(pts.length).toBeGreaterThan(80); for (const [x, y] of pts) expect(Math.abs(Math.hypot(x - 200, y - 200) - 100)).toBeLessThan(0.6);
  });
  test('crossing strands stay smooth', () => {
    // xy = 0 is two straight lines meeting at the origin; every piece must lie along one of them.
    const d = draw(one('(x−0.03)(y−0.04)=0.0001').plot, v, s)!.line; const segs = d.split('M').filter(Boolean).map((q) => q.split('L').map((z) => z.split(' ').map(Number)));
    expect(segs.length).toBeGreaterThan(100); for (const [[ax, ay], [bx, by]] of segs) expect(Math.min(Math.abs(ax - bx), Math.abs(ay - by))).toBeLessThan(1);
  });
  test('marks key points', () => {
    const it = readItems(['y=x^2−4', 'y=x+2'], {}).items.map((i) => i.plot); const got = marks(it[0], [it[1]], v, s);
    const has = (x: number, y: number, kind: string) => expect(got.some((q) => q.x === x && q.y === y && q.kind === kind), `${kind} ${x},${y} in ${JSON.stringify(got)}`).toBe(true);
    has(-2, 0, 'zero'); has(2, 0, 'zero'); has(0, -4, 'start'); has(3, 5, 'cross'); expect(marks(one('y=(x−1)^2+1').plot, [], v, s)).toContainEqual({ x: 1, y: 1, kind: 'valley' }); expect(marks(one('y=1/x').plot, [], v, s)).toEqual([]); expect(marks(one('y=sin(x)').plot, [], v, s).filter((q) => q.kind === 'peak').length).toBe(3);
  });
});
