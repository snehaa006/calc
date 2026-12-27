import { describe, expect, test, vi } from 'vitest';
vi.mock('react-native', () => ({ Platform: { OS: 'web' }, Animated: {}, Easing: { out: () => 0, in: () => 0, inOut: () => 0, back: () => 0, cubic: 0, linear: 0, bounce: 0 } }));
vi.mock('../src/look/fonts', () => ({ FACES: new Proxy({}, { get: () => ({ files: {}, lacks: '', scale: 1 }) }) }));
import { LOOKS, Theme } from '../src/look/theme';
import { contrast, hueOf, tone } from '../src/look/color';
import { HAND_RECIPES, describe as inWords, dress, grow, mixLooks, readCode, stream } from '../src/look/genes';
import { CARRIES, ORDER, Recipe, SLOTS, TOTAL, TRAITS, breed, decode, encode, fromCode, numberFrom, toCode, wordCodes } from '../src/look/recipe';
import { headOf, keyPath, DRAWN } from '../src/look/shapes';
import { Flow, SITE, anyRecipe, growMe, nextGeneration, readInvite, shareLink } from '../src/state/look';

const readableEverywhere = (t: Theme) => {
  const bad: string[] = [], need = (a: string, b: string, min: number, what: string) => { if (contrast(a, b) < min) bad.push(`${what} ${a} on ${b}: ${contrast(a, b).toFixed(2)}`); };
  need(t.bodyInk, t.body, 4.5, 'text'); need(t.bodyDim, t.body, 4.5, 'quiet text'); need(t.ink, t.panel, 7, 'panel text'); need(t.dim, t.panel, 4.5, 'quiet panel text');
  need(t.lcdInk, t.lcd, 7, 'display'); need(t.lcdDim, t.lcd, 4.5, 'quiet display'); need(t.axis, t.paper, 3, 'axis'); need(t.accent, t.lcd, 3, 'accent'); t.plots.forEach((c) => need(c, t.paper, 3, 'curve'));
  for (const [k, c] of Object.entries(t.keys)) { need(c.ink, c.face, 4.5, `${k} key`); need(c.alt, c.face, 4.5, `${k} second function`); }
  expect(bad, t.name).toEqual([]);
};
const plain: Recipe = { ...decode(BigInt(1)), layers: [] };
/** Everything about a look that can be seen, as one string. */
const face = (t: Theme) => JSON.stringify([t.body, t.lcd, t.keys, t.shape, t.cut, t.finish, t.pattern, t.weave, t.pack, t.buddy, t.mask, t.frame, t.layers]);

describe('looks', () => {
  test('every hand-made look is readable', () => { expect(LOOKS.length).toBe(8); LOOKS.forEach(readableEverywhere); });
  test('every paint is readable, however it is trimmed and tuned', () => { const r = stream('paint'); for (let paint = 0; paint < SLOTS.paint; paint++) for (const trim of [0, 1 + Math.floor(r() * 11)]) readableEverywhere(dress({ ...plain, paint, trim, tune: Math.floor(r() * 1000), shape: Math.floor(r() * 17) }, `paint ${paint}/${trim}`)); });
  test('a number becomes a look and turns back into the same number', () => {
    const r = stream('n');
    for (let i = 0; i < 1500; i++) { const n = BigInt(Array.from({ length: 1 + Math.floor(r() * 120) }, () => Math.floor(r() * 10)).join('')); expect(encode(decode(n))).toBe(n); expect(fromCode(toCode(decode(n)))).toEqual(decode(n)); }
    for (const n of [BigInt(0), TOTAL - BigInt(1), TOTAL, TOTAL + BigInt(1), TOTAL * BigInt(520000), TOTAL * BigInt(520001)]) expect(encode(decode(n))).toBe(n);
  });
  test('there is no last number: longer ones keep adding layers', () => {
    const layers = [10, 60, 120, 240, 399].map((d) => decode(BigInt('7'.repeat(d))).layers.length);
    expect(layers[0]).toBe(0); for (let i = 1; i < layers.length; i++) expect(layers[i]).toBeGreaterThan(layers[i - 1]);
  });
  test('the first 6,000 numbers all look different, neighbours included', () => {
    const seen = new Set<string>(); let alike = 0;
    for (let n = 0; n < 6000; n++) { const g = decode(BigInt(n)); seen.add(face(dress(g, 'x'))); if (n) { const p = decode(BigInt(n - 1)); if (ORDER.filter((k) => SLOTS[k] < 100 && g[k] === p[k]).length > 7) alike++; } }
    expect(seen.size).toBe(6000); expect(alike).toBeLessThan(15);
  });
  test('numbers and words are read the way people expect', () => {
    expect(numberFrom('9,118')).toBe(BigInt(9118)); expect(numberFrom('−0.5')).toBe(BigInt(5)); expect(numberFrom('x')).toBeNull(); expect(numberFrom('0')).toBe(BigInt(0));
    expect(wordCodes('Hi').letters).toEqual([['H', 72], ['i', 105]]); expect(wordCodes('Hi').number).toBe(BigInt(72105)); expect(wordCodes('  ').number).toBeNull();
    expect(inWords(decode(BigInt(9118))).length).toBeGreaterThan(40);
  });
  test('the same person always gets the same look, and others differ', () => {
    expect(grow('Sneha')).toEqual(grow(' sneha '));
    const names = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Zoya', 'Dev', 'Tara', 'Ishaan', 'Nila', 'Omkar', '李雷', 'Åsa', 'x', '🦊'];
    expect(new Set(names.map((n) => toCode(grow(n).recipe))).size).toBe(names.length);
    expect(toCode(grow('Sneha').recipe)).toBe(toCode(decode(BigInt('11511010110497')))); expect(toCode(grow('Sneha', 1).recipe)).not.toBe(toCode(grow('Sneha').recipe));
    for (const n of names) { const g = grow(n).recipe; expect(readCode(toCode(g))).toEqual(g); }
  });
  test('two traits come down from the person before, but never the colours', () => {
    let parent = grow('First').recipe;
    for (let i = 0; i < 60; i++) { const { recipe, kept } = grow(`Friend ${i}`, 0, parent); expect(kept.length).toBe(2); kept.forEach((k) => TRAITS[k].forEach((s) => expect(recipe[s]).toBe(parent[s]))); expect(recipe.paint).not.toBe(parent.paint); parent = recipe; }
  });
  test('codes from before still open', () => {
    const old = readCode('3a21b4')!; expect(old).toBeNull(); const g = readCode('321654')!; expect(readableEverywhere(dress(g, 'old'))).toBeUndefined(); expect(g.paint).toBe(2304 + 8 + 3); expect(readCode('zzzzzz')).toBeNull(); expect(readCode('')).toBeNull();
  });
  test('hues survive the trip to a colour and back', () => { for (let h = 0; h < 360; h += 15) { const d = Math.abs(((hueOf(tone(0.7, 0.1, h)) - h + 540) % 360) - 180); expect(d).toBeLessThan(3); } });
  test('outlines are always drawable', () => {
    for (let i = 0; i < 1000; i++) { for (const s of DRAWN) expect(keyPath(s, i, 'Seven')).not.toMatch(/NaN|Infinity|undefined/); const h = headOf(i % 2 ? 'morph' : 'ghost', i); expect(h.path).not.toMatch(/NaN/); expect(Math.min(...h.points.flat())).toBeGreaterThan(-3); expect(Math.max(...h.points.flat())).toBeLessThan(106); }
  });
});
describe('mixing and evolving', () => {
  test('a child takes from both parents, and the same pair has many children', () => {
    const a = HAND_RECIPES.web, b = HAND_RECIPES.kitty, kids = Array.from({ length: 200 }, (_, i) => mixLooks(a, b, i));
    expect(new Set(kids.map((k) => toCode(k.child))).size).toBe(200); expect(mixLooks(a, b, 3)).toEqual(mixLooks(a, b, 3));
    for (const { child, from } of kids) for (const [t, side] of Object.entries(from)) if (side === 'a' || side === 'b') TRAITS[t as keyof typeof TRAITS].filter((s) => !['weave', 'cut', 'mould'].includes(s)).forEach((s) => expect(child[s]).toBe((side === 'a' ? a : b)[s]));
  });
  test('it never settles: 3,000 generations, none alike, all readable, even from one repeated answer', () => {
    const r = stream('evolve'); let now: Flow = { code: toCode(HAND_RECIPES.classic), name: 'Classic', gen: 0 }, was = dress(HAND_RECIPES.classic, 'x'); const seen = new Set<string>(), bodies = new Set<string>(); let deep = 0;
    for (let i = 0; i < 3000; i++) {
      now = nextGeneration(now, i % 3 ? '4' : i % 2 ? null : String(i), r);
      const g = readCode(now.code)!, t = dress(g, 'x'); seen.add(face(t)); bodies.add(t.body); deep = Math.max(deep, g.layers.length);
      expect(t.body).not.toBe(was.body); expect(g.layers.length).toBeLessThanOrEqual(CARRIES); if (i % 10 === 0) readableEverywhere(t); was = t;
    }
    expect(seen.size).toBe(3000); expect(bodies.size).toBeGreaterThan(1500); expect(deep).toBeGreaterThan(3); expect(now.gen).toBe(3000);
  });
  test('breeding from the same two parents never has a fixed outcome', () => { const a = anyRecipe(stream(1)), b = anyRecipe(stream(2)); expect(new Set(Array.from({ length: 500 }, (_, i) => toCode(breed(a, b, stream(i)).child))).size).toBe(500); });
});
describe('passing it on', () => {
  const chainOf = (n: number) => { const chain: { name: string; genes: string }[] = []; for (let i = 0; i < n; i++) chain.push({ name: `P${i}`, genes: growMe(`P${i}`, 0, chain).genes }); return chain; };
  test('a link carries the chain', () => {
    const chain = chainOf(3), me = growMe('Zoë 🌙', 0, chain), url = shareLink(me, chain, 0);
    expect(url.startsWith(`${SITE}#pass=`)).toBe(true);
    expect(readInvite(url)).toEqual({ chain: [...chain, { name: 'Zoë 🌙', genes: me.genes }], before: 0 });
  });
  test('long chains keep counting', () => { const chain = chainOf(20), got = readInvite(shareLink(growMe('End', 0, chain), chain, 5))!; expect(got.chain.length).toBe(8); expect(got.before + got.chain.length).toBe(26); expect(got.chain[7].name).toBe('End'); });
  test('broken or tampered links are ignored', () => {
    const b64 = (x: unknown) => btoa(unescape(encodeURIComponent(JSON.stringify(x)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    for (const bad of ['', '#pass=', '#pass=%%%', '#pass=AAAAAAAAAAAA', `#pass=${b64([0])}`, `#pass=${b64([0, ['A', 'zzzzzz']])}`, `#pass=${b64([0, ['', '000000']])}`, `#pass=${b64({ a: 1, b: 'long enough' })}`, `#pass=${b64([0, [5, '000000']])}`]) expect(readInvite(bad), bad).toBeNull();
    expect(readInvite(`#pass=${b64([-4, ['<b>Eve</b>\u202e with a very very long name', '000000']])}`)).toEqual({ chain: [{ name: 'bEve/b with a very', genes: '000000' }], before: 0 });
  });
});
