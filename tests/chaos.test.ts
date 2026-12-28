import { describe, expect, test, vi } from 'vitest';
vi.mock('react-native', () => ({ Platform: { OS: 'web' }, Animated: {}, Easing: { out: () => 0, in: () => 0, inOut: () => 0, back: () => 0, cubic: 0, linear: 0, bounce: 0 } }));
vi.mock('../src/look/fonts', () => ({ FACES: new Proxy({}, { get: () => ({ files: {}, lacks: '', scale: 1 }) }) }));
import { stream } from '../src/look/genes';
import { Kind, createDirector, deck } from '../src/fx/director';
import { BURSTS, burstOf, sample } from '../src/fx/bursts';
import { BOARDS_MADE, BURSTS_MADE, MOVES_MADE, Seat, boardCount, burstCount, dealer, makeBoard, makeBurst, makeMove, moveCount } from '../src/fx/forge';
import { FAMOUS, identities } from '../src/fx/identities';
import { Actor, CUE, DANCES, PARTS, PLANS, REVEALS, SHORTEST, TWIST, actorAt, answerAt, cameraAt, danceName, drawNumber, lengthOf, planOf, poolOf, revealName, twists, written } from '../src/fx/performance';
import { nextNumber } from '../src/state/stage';
import { dealStore } from '../src/state/deal';
import { compile } from '../src/engine/real';
import { parse } from '../src/engine/parse';
import { toCells } from '../src/math/cells';

describe('chaos', () => {
  const counter = () => { const n: Record<string, number> = {}; return (k: Kind) => { n[k] = (n[k] ?? 0) + 1; return n[k] - 1; }; };
  test('30,000 presses without a single repeat', () => {
    const d = createDirector(77, counter()), rolls = Array.from({ length: 30000 }, () => d('unhinged'));
    const moves = rolls.map((r) => r.move).filter((x) => x !== null), boards = rolls.map((r) => r.board).filter((x) => x !== null), bursts = rolls.flatMap((r) => [r.burst, r.second]).filter(Boolean);
    expect(moves.length + boards.length).toBe(30000); expect(new Set(moves).size).toBe(moves.length); expect(new Set(boards).size).toBe(boards.length); expect(new Set(bursts).size).toBe(bursts.length); expect(bursts.length).toBeGreaterThan(40000); expect(rolls.some((r) => r.cameo)).toBe(true);
    for (let i = 1; i < moves.length; i++) expect(moves[i]! % MOVES_MADE.families).not.toBe(moves[i - 1]! % MOVES_MADE.families);
    expect(Array.from({ length: 50 }, () => d('calm')).every((r) => r.move === null && !r.burst && r.board === null && !r.cameo)).toBe(true);
    const one = deck(['only']); expect([one(), one()]).toEqual(['only', 'only']);
  });
  test('the dealer covers the whole deck, carries on past it, and differs from person to person', () => {
    const size = { families: 7, variations: 12 }, a = dealer(size, 1), first = Array.from({ length: 84 }, (_, i) => a(i)); expect([...first].sort((x, y) => x - y)).toEqual(Array.from({ length: 84 }, (_, i) => i));
    expect(new Set(Array.from({ length: 840 }, (_, i) => a(i))).size).toBe(840); expect(dealer(size, 1)(50)).toBe(first[50]); expect(Array.from({ length: 84 }, (_, i) => dealer(size, 2)(i))).not.toEqual(first);
  });
  test('every key animation is its own, starts and ends at rest, and stays in reach', () => {
    const prints = new Set<string>(), turn = (v = 0) => Math.abs(((v % 360) + 540) % 360 - 180);
    for (let n = 0; n < moveCount; n++) {
      const m = makeMove(n, () => 0.4), at = Array.from({ length: 13 }, (_, i) => m.at(i / 12)); prints.add(at.map((p) => Object.values(p).map((v) => v.toFixed(2)).join()).join('|') + m.ms);
      const [a, z] = [m.at(0), m.at(1)], still = (p: typeof a) => Math.abs(p.x ?? 0) < 1 && Math.abs(p.y ?? 0) < 1 && Math.abs((p.s ?? 1) - 1) < 0.03 && Math.abs((p.o ?? 1) - 1) < 0.03;
      if (!still(a) || (!still(z) && n % 1 === 0 && Math.floor(n / (MOVES_MADE.families * 11 * 11)) !== 4)) throw new Error(`move ${n} is not at rest: ${JSON.stringify([a, z])}`);
      for (const p of at) { for (const v of Object.values(p)) if (!Number.isFinite(v)) throw new Error(`move ${n} is not finite`); if (Math.abs(p.x ?? 0) > 130 || Math.abs(p.y ?? 0) > 130) throw new Error(`move ${n} flies off`); }
      expect(turn(a.r) + turn(a.rx) + turn(a.ry)).toBeLessThan(1);
    }
    expect(moveCount).toBeGreaterThan(10000); expect(prints.size).toBe(moveCount);
    for (let n = moveCount; n < moveCount * 4; n += 997) { const m = makeMove(n, stream(n)); for (let i = 0; i <= 20; i++) for (const v of Object.values(m.at(i / 20))) expect(Number.isFinite(v)).toBe(true); expect(m.ms).toBeLessThan(5000); }
  });
  test('every keypad animation stays finite and comes home', () => {
    const seats: Seat[] = [[0, 0, true], [-120, 90, false], [160, -140, false]].map(([dx, dy, self], i) => ({ dx: dx as number, dy: dy as number, d: Math.hypot(dx as number, dy as number), gx: [0.5, 0.1, 0.9][i], gy: [4, 6, 1][i], self: self as boolean, w: 374 })), prints = new Set<string>();
    for (let n = 0; n < boardCount * 2; n++) {
      const all = seats.map((s, i) => makeBoard(n, s, 5, stream(`${n % 7}${i}`)));
      prints.add(all.map((m) => `${m.delay}/${m.ms}/${[0.2, 0.45, 0.8].map((t) => Object.values(m.at(t)).map((v) => v.toFixed(1)).join()).join(';')}`).join('|'));
      for (const m of all) { expect(m.delay + m.ms).toBeLessThan(1400); for (const t of [0, 0.3, 0.5, 0.7, 0.9999]) { const p = m.at(t); for (const v of Object.values(p)) if (!Number.isFinite(v)) throw new Error(`board ${n}`); if ((t === 0 || t > 0.99) && (Math.abs(p.x ?? 0) > 2 || Math.abs(p.y ?? 0) > 2 || Math.abs((p.o ?? 1) - 1) > 0.05)) throw new Error(`board ${n} left a key behind at ${t}: ${JSON.stringify(p)}`); } }
    }
    expect(boardCount).toBe(BOARDS_MADE.families * BOARDS_MADE.variations); expect(prints.size).toBeGreaterThan(boardCount * 1.6);
  });
  test('every burst stays finite and fades out', () => {
    const check = (name: string, b: { pieces: (typeof BURSTS)[string]['pieces'] }, s: number) => { const ps = b.pieces({ x: 40 + (s % 5) * 80, y: 600, w: 60, W: 390, H: 844, r: stream(s), label: String(s % 10) }); if (!ps.length || ps.length > 26) throw new Error(`${name} has ${ps.length} pieces`); for (const p of ps) { const k = sample(p); for (const v of [...k.x, ...k.y, ...k.s, ...k.o]) if (!Number.isFinite(v)) throw new Error(`${name} is not finite`); if (k.o[k.o.length - 1] >= 0.05) throw new Error(`${name} leaves something behind`); } return ps; };
    for (const [name, b] of Object.entries(BURSTS)) for (let s = 0; s < 25; s++) check(name, b, s);
    const prints = new Set<string>(); for (let n = 0; n < burstCount; n++) { const ps = check(`#${n}`, makeBurst(n), 3); prints.add(ps.slice(0, 6).map((p) => `${p.draw}${[0.25, 0.5].map((t) => { const q = p.path(t); return `${q.x.toFixed(1)},${q.y.toFixed(1)},${q.r?.toFixed(0)},${q.s?.toFixed(2)}`; })}`).join('|')); }
    expect(burstCount).toBe(BURSTS_MADE.families * BURSTS_MADE.variations); expect(burstCount).toBeGreaterThan(8000); expect(prints.size).toBe(burstCount);
    for (let n = burstCount; n < burstCount * 4; n += 811) check(`#${n}`, makeBurst(n), n); check('rocket#9', burstOf('rocket#9')!, 1); expect(burstOf('nope')).toBeUndefined();
  });
  test('the overthinking is always true', () => {
    const env = { angle: 'rad' as const, vars: {}, fns: {} };
    let n = 0;
    for (const v of [0, 1, 2, 4, 7, 12, 60, 99, 1234, 98765, 0.5, 3.14159, -3, -0.25, 1e7, 2.5e-4, 1e15]) for (let s = 0; s < 12; s++) for (const id of identities(v, stream(s))) { const got = compile(id, env)({}); expect(Math.abs(got - v), `${JSON.stringify(id)} = ${got}, not ${v}`).toBeLessThanOrEqual(1e-6 * Math.max(1, Math.abs(v))); n++; }
    expect(n).toBeGreaterThan(1200); expect(identities(4, stream(1)).length).toBeGreaterThan(8);
    FAMOUS.forEach((f) => expect(toCells(parse(f)).length, f).toBeGreaterThan(2));
  });
});
describe('one number, one performance', () => {
  test('within any length, no number comes up twice', () => {
    for (const [salt, digits] of [[1, 7], [77, 7], [5, 9], [5, 16], [123456, 40]]) { const seen = new Set<string>(); for (let k = 0; k < 8000; k++) { const n = drawNumber(k, salt, digits); if (n.length !== digits || !/^[1-9]\d+$/.test(n)) throw new Error(n); seen.add(n); } expect(seen.size).toBe(8000); }
    expect(drawNumber(5, 1)).not.toBe(drawNumber(5, 2)); expect(poolOf(7)).toBe(BigInt(9000000)); expect(drawNumber(0, 3, 2)).toHaveLength(2); expect(new Set(Array.from({ length: 90 }, (_, k) => drawNumber(k, 3, 2))).size).toBe(90);
  });
  test('30,000 sums, 30,000 different numbers, of every length, and it never runs out', () => {
    dealStore.set({ salt: 42, pools: {}, seen: { move: 0, burst: 0, board: 0, show: 0, curtain: 0 } });
    const r = stream('flips'), all = Array.from({ length: 30000 }, () => nextNumber(r)), sizes = all.map((n) => n.length);
    expect(new Set(all).size).toBe(30000); expect(Math.min(...sizes)).toBe(SHORTEST); expect(Math.max(...sizes)).toBeGreaterThan(30); expect(sizes.filter((d) => d > 8).length / 30000).toBeGreaterThan(0.5);
    // Use up every seven-digit number, and it simply moves on to longer ones.
    dealStore.set({ pools: { 7: 9_000_000, 8: 90_000_000 } }); expect(nextNumber(() => 0.99)).toHaveLength(9);
  });
  test('longer numbers have more twists, with no limit', () => {
    const count = [7, 10, 20, 60, 300].map((d) => planOf('7'.repeat(d)).twists.length); expect(count[0]).toBe(0); for (let i = 1; i < count.length; i++) expect(count[i]).toBeGreaterThan(count[i - 1]); expect(count[4]).toBeGreaterThan(90);
    const seen = new Set<string>(); for (let k = 0; k < 400; k++) planOf(drawNumber(k, 9, 14)).twists.forEach((t) => seen.add(t.kind)); expect(seen.size).toBe(TWIST.length);
    // Same start, different twists.
    const a = planOf(BigInt(2467889) + BigInt(PLANS) * BigInt(41)), b = planOf(2467889); expect(a.world).toBe(b.world); expect(a.dance).toBe(b.dance); expect(a.twists.length).toBe(1); expect(b.twists.length).toBe(0); expect(a.id).not.toBe(b.id);
    expect(lengthOf(planOf('9'.repeat(200)))).toBeLessThan(4800); expect(twists(planOf('9'.repeat(200)), 'dance', 3).length).toBeLessThanOrEqual(3);
    expect(written('6663191204417')).toBe('6,663,191,204,417'); expect(written('1'.repeat(40)).length).toBeLessThan(26);
  });
  test('every number is its own plan, and plays the same every time', () => {
    expect(PLANS).toBeGreaterThan(10_000_000); expect(planOf('2467889')).toEqual(planOf(2467889)); expect(planOf(9_999_999).world).toBeLessThan(PARTS.world);
    const key = (n: number) => { const { n: _, id: _i, twists: _t, ...p } = planOf(n); return Object.values(p).join(); }, seen = new Set<string>(); for (let n = 2_000_000; n < 2_060_000; n++) seen.add(key(n)); expect(seen.size).toBe(60000);
    const used = Object.fromEntries(Object.keys(PARTS).map((k) => [k, new Set<number>()])); for (let k = 0; k < 600; k++) { const p = planOf(drawNumber(k, 4)); for (const q of Object.keys(PARTS) as (keyof typeof PARTS)[]) used[q].add(p[q]); } for (const [k, v] of Object.entries(PARTS)) expect(used[k].size, k).toBe(v);
    expect(Object.keys(DANCES).length).toBe(PARTS.dance); expect(Object.keys(REVEALS).length).toBe(PARTS.reveal);
  });
  test('even absurdly long numbers keep everyone on stage', () => {
    for (let k = 0; k < 160; k++) { const plan = planOf(drawNumber(k, 6, 9 + (k % 60))); for (let i = 0; i < 3; i++) { const at = actorAt(plan, { i, n: 3, k: i / 2, op: i === 1, home: (i - 1) * 50, a: 0.4, b: 0.6, c: 0.2 }, { R: 152, V: 240, d: 1 }, { x: 0, y: -200 }), cam = cameraAt(plan, 1); for (let q = 0; q <= 60; q++) { for (const p of [at(q / 60), cam(q / 60)]) { for (const v of Object.values(p)) if (!Number.isFinite(v)) throw new Error(plan.id); if (Math.abs(p.x!) > 520 || Math.abs(p.y!) > 820) throw new Error(`${plan.id} leaves the stage: ${JSON.stringify(p)}`); } } const near = at(CUE.hit - 0.0005); expect(Math.hypot(near.x!, near.y!)).toBeLessThan(14); } }
  });
  test('every dance starts in the display, ends in the crash, and every answer lands where it belongs', () => {
    const room = { R: 152, V: 240, d: 1 }, wide = { W: 390, H: 844, d: -1 }, prints = new Set<string>();
    for (let dance = 0; dance < PARTS.dance; dance++) for (const n of [1, 3, 9]) {
      const plan = { ...planOf(2467889), dance }, line: string[] = [];
      for (let i = 0; i < n; i++) {
        const m: Actor = { i, n, k: n > 1 ? i / (n - 1) : 0.5, op: i === (n >> 1), home: (i - (n - 1) / 2) * 40, a: 0.3, b: 0.7, c: 0.5 }, at = actorAt(plan, m, room, { x: 0, y: -200 }), name = danceName(plan);
        for (let q = 0; q <= 100; q++) { const p = at(q / 100); for (const v of Object.values(p)) if (!Number.isFinite(v)) throw new Error(`${name} at ${q}`); if (Math.abs(p.x!) > 480 || Math.abs(p.y!) > 760) throw new Error(`${name} leaves the stage: ${JSON.stringify(p)}`); }
        const near = at(CUE.hit - 0.0005); expect(Math.hypot(near.x!, near.y!), name).toBeLessThan(12); expect(at(CUE.hit).o).toBe(0); expect(Math.abs(at(0).y! + 200)).toBeLessThan(12);
        if (n === 3) line.push([0.2, 0.3, 0.4, 0.5].map((q) => `${at(q).x!.toFixed(0)},${at(q).y!.toFixed(0)},${at(q).s!.toFixed(1)}`).join());
      }
      if (n === 3) prints.add(line.join('|'));
    }
    expect(prints.size).toBe(PARTS.dance);
    for (let reveal = 0; reveal < PARTS.reveal; reveal++) for (const m of [1, 2, 7]) for (let j = 0; j < m; j++) {
      const plan = { ...planOf(7654321), reveal }, home = (j - (m - 1) / 2) * 60, at = answerAt(plan, { j, m, home }, wide);
      for (let q = 0; q <= 100; q++) for (const v of Object.values(at(q / 100))) if (!Number.isFinite(v)) throw new Error(revealName(plan));
      const p = at(CUE.land), flat = (v = 0) => Math.abs(((v % 360) + 540) % 360 - 180); expect(at(CUE.hit - 0.01).o).toBe(0); expect(Math.abs(p.x! - home) + Math.abs(p.y!), revealName(plan)).toBeLessThan(2); expect(Math.abs(p.s! * p.sx! - 1), revealName(plan)).toBeLessThan(0.03); expect(p.o).toBe(1); expect(flat(p.r) + flat(p.rx) + flat(p.ry), revealName(plan)).toBeLessThan(2);
    }
    for (let camera = 0; camera < PARTS.camera; camera++) { const at = cameraAt({ ...planOf(1234567), camera }, 1), p = at(0.86); expect(Math.abs(p.x!) + Math.abs(p.y!) + Math.abs(p.r!)).toBeLessThan(1.5); }
  });
});
