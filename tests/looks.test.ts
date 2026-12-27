import { describe, expect, test, vi } from 'vitest';
vi.mock('react-native', () => ({ Platform: { OS: 'web' }, Animated: {}, Easing: { out: () => 0, in: () => 0, inOut: () => 0, back: () => 0, cubic: 0, linear: 0, bounce: 0 } }));
vi.mock('../src/look/fonts', () => ({ FACES: new Proxy({}, { get: () => ({ files: {}, lacks: '', scale: 1 }) }) }));
import { LOOKS, Theme } from '../src/look/theme';
import { contrast } from '../src/look/color';
import { BUDDIES, FACE_IDS, Genes, PACKS, PALETTES, PATTERNS, SHAPES, VIBES, decode, dress, encode, grow, stream } from '../src/look/genes';
import { SITE, growMe, readInvite, shareLink } from '../src/state/look';
import { createDirector, deck } from '../src/fx/director';
import { BURSTS, sample } from '../src/fx/bursts';
import { FAMOUS, identities } from '../src/fx/identities';
import { SHOWS, pickShow } from '../src/fx/shows';
import { compile } from '../src/engine/real';
import { parse } from '../src/engine/parse';
import { toCells } from '../src/math/cells';

const readableEverywhere = (t: Theme) => {
  const need = (a: string, b: string, min: number, what: string) => expect(contrast(a, b), `${t.name}: ${what} ${a} on ${b}`).toBeGreaterThanOrEqual(min);
  need(t.bodyInk, t.body, 4.5, 'text'); need(t.bodyDim, t.body, 4.5, 'quiet text'); need(t.ink, t.panel, 7, 'panel text'); need(t.dim, t.panel, 4.5, 'quiet panel text');
  need(t.lcdInk, t.lcd, 7, 'display'); need(t.lcdDim, t.lcd, 4.5, 'quiet display'); need(t.axis, t.paper, 3, 'axis'); t.plots.forEach((c) => need(c, t.paper, 3, 'curve'));
  for (const [k, c] of Object.entries(t.keys)) { need(c.ink, c.face, 4.5, `${k} key`); need(c.alt, c.face, 4.5, `${k} second function`); }
};
describe('looks', () => {
  test('every hand-made look is readable', () => { expect(LOOKS.length).toBe(7); LOOKS.forEach(readableEverywhere); });
  test('every palette is readable', () => PALETTES.forEach((_, palette) => readableEverywhere(dress({ palette, shape: 0, pattern: 0, pack: 0, face: 0, buddy: 0 }, PALETTES[palette].name))));
  test('the same person always gets the same look, and others differ', () => {
    expect(grow('Sneha', 'night')).toEqual(grow(' sneha ', 'night'));
    const names = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Zoya', 'Dev', 'Tara', 'Ishaan', 'Nila', 'Omkar', '李雷', 'Åsa', 'x', '🦊'];
    expect(new Set(names.map((n) => encode(grow(n, null).genes))).size).toBe(names.length);
    for (const n of names) for (const v of [null, ...VIBES.map((x) => x.id)]) { const g = grow(n, v).genes; expect(decode(encode(g))).toEqual(g); }
  });
  test('two traits come down from the person before, but never the colours', () => {
    let parent: Genes = grow('First', 'chaos').genes;
    for (let i = 0; i < 60; i++) { const { genes, kept } = grow(`Friend ${i}`, VIBES[i % 6].id, 0, parent); expect(kept.length).toBe(2); kept.forEach((k) => expect(genes[k]).toBe(parent[k])); expect(genes.palette).not.toBe(parent.palette); parent = genes; }
  });
  test('all genes are reachable', () => {
    const seen = Array.from({ length: 900 }, (_, i) => grow(`n${i}`, null).genes);
    for (const [k, n] of [['palette', PALETTES.length], ['shape', SHAPES.length], ['pattern', PATTERNS.length], ['pack', PACKS.length], ['face', FACE_IDS.length], ['buddy', BUDDIES.length]] as [keyof Genes, number][]) expect(new Set(seen.map((g) => g[k])).size).toBe(n);
  });
});
describe('passing it on', () => {
  const chainOf = (n: number) => { const chain: { name: string; genes: string }[] = []; for (let i = 0; i < n; i++) chain.push({ name: `P${i}`, genes: growMe(`P${i}`, null, 0, chain).genes }); return chain; };
  test('a link carries the chain', () => {
    const chain = chainOf(3), me = growMe('Zoë 🌙', 'night', 0, chain), url = shareLink(me, chain, 0);
    expect(url.startsWith(`${SITE}#pass=`)).toBe(true);
    expect(readInvite(url)).toEqual({ chain: [...chain, { name: 'Zoë 🌙', genes: me.genes }], before: 0 });
  });
  test('long chains keep counting', () => { const chain = chainOf(20), got = readInvite(shareLink(growMe('End', null, 0, chain), chain, 5))!; expect(got.chain.length).toBe(8); expect(got.before + got.chain.length).toBe(26); expect(got.chain[7].name).toBe('End'); });
  test('broken or tampered links are ignored', () => {
    const b64 = (x: unknown) => btoa(unescape(encodeURIComponent(JSON.stringify(x)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    for (const bad of ['', '#pass=', '#pass=%%%', '#pass=AAAAAAAAAAAA', `#pass=${b64([0])}`, `#pass=${b64([0, ['A', 'zzzzzz']])}`, `#pass=${b64([0, ['', '000000']])}`, `#pass=${b64({ a: 1, b: 'long enough' })}`, `#pass=${b64([0, [5, '000000']])}`]) expect(readInvite(bad), bad).toBeNull();
    expect(readInvite(`#pass=${b64([-4, ['<b>Eve</b>\u202e with a very very long name', '000000']])}`)).toEqual({ chain: [{ name: 'bEve/b with a very', genes: '000000' }], before: 0 });
  });
});
describe('chaos', () => {
  test('nothing repeats back to back, and everything turns up', () => {
    const d = createDirector(), rolls = Array.from({ length: 3000 }, () => d('wild'));
    for (let i = 1; i < rolls.length; i++) expect(rolls[i].move).not.toBe(rolls[i - 1].move);
    const fired = rolls.map((r) => r.burst).filter(Boolean); for (let i = 1; i < fired.length; i++) expect(fired[i]).not.toBe(fired[i - 1]);
    expect(new Set(fired).size).toBe(Object.keys(BURSTS).length); expect(new Set(rolls.map((r) => `${r.move}|${r.burst}|${r.board}`)).size).toBeGreaterThan(400); expect(rolls.some((r) => r.cameo)).toBe(true);
    expect(Array.from({ length: 50 }, () => d('calm')).every((r) => r.move === 'press' && !r.burst && !r.board && !r.cameo)).toBe(true);
    const one = deck(['only']); expect([one(), one()]).toEqual(['only', 'only']);
  });
  test('every burst stays finite and fades out', () => {
    for (const [name, b] of Object.entries(BURSTS)) for (let s = 0; s < 25; s++) { const ps = b.pieces({ x: 200, y: 600, w: 60, W: 390, H: 844, r: stream(s) }); expect(ps.length, name).toBeLessThanOrEqual(16); for (const p of ps) { const k = sample(p); for (const v of [...k.x, ...k.y, ...k.s, ...k.o]) expect(Number.isFinite(v), name).toBe(true); expect(k.o[k.o.length - 1], `${name} leaves something behind`).toBeLessThan(0.05); } }
  });
  test('the overthinking is always true', () => {
    const env = { angle: 'rad' as const, vars: {}, fns: {} };
    let n = 0;
    for (const v of [0, 1, 2, 4, 7, 12, 60, 99, 1234, 98765, 0.5, 3.14159, -3, -0.25, 1e7, 2.5e-4, 1e15]) for (let s = 0; s < 12; s++) for (const id of identities(v, stream(s))) { const got = compile(id, env)({}); expect(Math.abs(got - v), `${JSON.stringify(id)} = ${got}, not ${v}`).toBeLessThanOrEqual(1e-6 * Math.max(1, Math.abs(v))); n++; }
    expect(n).toBeGreaterThan(1200); expect(identities(4, stream(1)).length).toBeGreaterThan(8);
    FAMOUS.forEach((f) => expect(toCells(parse(f)).length, f).toBeGreaterThan(2));
  });
  test('shows suit the answer', () => {
    const roots = { k: 'roots' } as never, real = { k: 'real', v: 4 } as never;
    for (let i = 0; i < 60; i++) { expect(['overthink', 'working', 'reels']).not.toContain(pickShow({ lines: [[{ c: 'x' }], [{ c: 'y' }]] }, roots, 0)); expect(SHOWS).toContain(pickShow({ lines: [[{ c: '4' }]] }, real, 5)); }
  });
});
