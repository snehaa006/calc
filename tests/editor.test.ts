import { expect, test } from 'vitest';
import { backspace, emptyDoc, insertTemplate, left, right, typed, typeChar, docOf, Doc } from '../src/math/editor';
import { toCells, toText } from '../src/math/cells';
import { parse } from '../src/engine/parse';
import { flat, at } from './helpers';
import { EXAMPLES } from '../src/state/graph';
import { draw, readItems } from '../src/engine/graph';

const type = (s: string) => [...s].reduce(typeChar, emptyDoc);
test.each([
  ['1/2 +3', '[1/2]+3'], ['x^2 +1', 'x^{2}+1'], ['sin(x)/x ', '[sin(x)/x]'], ['(x+1)/(x-1) ', '[(x+1)/(x−1)]'], ['sqrt(x+1)+2', '√{x+1}+2'], ['abs(x)^2/3  +1', '|x|^{[2/3]}+1'], ['2pi', '2π'], ['x^-1 ', 'x^{−1}'], ['3*4', '3×4'],
])('typing %s', (s, want) => expect(flat(typed(s))).toBe(want));

test('a times sin is not arcsin', () => {
  expect(toText(typed('asin(x)'))).toBe('a sin(x)'); expect(toText(typed('arcsin(x)'))).toBe('asin(x)');
  expect(parse(toText(typed('acos(bx)')))).toMatchObject({ t: 'bin', op: '*' });
});
test('deleting everything always reaches empty', () => {
  for (const s of ['1/2 +3', 'sqrt(x^2 +1)', 'abs(sin(x))/3 ', 'x^y^z', 'sum', 'arcsin(2)']) {
    let d = type(s), n = 0;
    while (d.row.length && n++ < 80) d = backspace(d);
    expect(d.row, s).toEqual([]);
  }
  for (const f of ['int', 'sum', 'prod', 'deriv', 'logb', 'root', 'frac', 'sup'] as const) { let d: Doc = insertTemplate(emptyDoc, f); d = typeChar(d, '5'); let n = 0; d = docOf(d.row); while (d.row.length && n++ < 20) d = backspace(d); expect(d.row, f).toEqual([]); }
});
test('the cursor walks through every box and back', () => {
  let d: Doc = { ...docOf(typed('1/2 +sqrt(x)^3 ')), path: [], pos: 0 }, n = 0;
  while ((d.path.length || d.pos < d.row.length) && n++ < 60) d = right(d);
  expect(d).toMatchObject({ path: [], pos: d.row.length });
  n = 0;
  while ((d.path.length || d.pos > 0) && n++ < 60) d = left(d);
  expect(d).toMatchObject({ path: [], pos: 0 });
});
test('what is shown reads back as the same maths', () => {
  for (const s of ['(x+1)^2/(3x)', '-x^2+2(x-1)', '2×3x', 'sin(x)^2', 'x^(1/2)', '−(x+1)', '1−(x−2)', '(2x)/(3)×4', 'nCr(5,2)x', 'abs(x−3)!', 'sqrt(x)^3', '(−2)^2', 'x×(−3)', '2^(x+1)', '(1/2)^x', 'e^x×x', '3×10^2', '5−(−x)', 'logb(2,x+1)', '(x+1)(x+2)', 'mod(7,3)+x', '7×mod(9,x)', 'Σ(n,1,3,n+x)', 'Σ(n,1,3,n)+x', '∫(t,0,1,t+x)×2']) {
    const n = parse(s);
    for (const x of [1, 2, 4]) expect(at(parse(toText(toCells(n))), { x }), s).toBeCloseTo(at(n, { x }), 9);
  }
});
test('every example graph draws', () => {
  for (const e of EXAMPLES) {
    const { items, missing } = readItems(e.lines.map((l) => toText(typed(l))), Object.fromEntries(Object.entries(e.sliders ?? {}).map(([k, s]) => [k, s.v])));
    expect(missing, e.name).toEqual([]);
    items.forEach((it, i) => { expect(it.error, `${e.name} ${i}`).toBeUndefined(); expect(draw(it.plot, e.view ?? { cx: 0, cy: 0, scale: 32 }, { w: 390, h: 400 })?.line.length, `${e.name} ${i}`).toBeGreaterThan(100); });
  }
});
