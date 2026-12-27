/** Needlessly complicated but completely true ways to write a number. */
import { CalcError, Node, bin, call, neg, num, parse, vr } from '../engine/parse';

type Rnd = () => number;
const P = (s: string) => parse(s);
const int = (r: Rnd, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

/** Expressions equal to v. Every one is checked against the real engine in the tests. */
export function identities(v: number, r: Rnd): Node[] {
  if (!isFinite(v)) return [];
  const a = Math.abs(v), n = num(a, plain(a)), wrap = (x: Node) => (v < 0 ? neg(x) : x);
  const out: Node[] = [];
  const add = (f: () => Node) => { try { out.push(wrap(f())); } catch (e) { if (!(e instanceof CalcError)) throw e; } };
  const whole = Number.isInteger(a), k = int(r, 2, 9);
  const one = [P('sin(π/2)'), P('e^0'), bin('+', bin('^', call('sin', num(k)), num(2)), bin('^', call('cos', num(k)), num(2))), P('ln(e)'), P('0!'), call('nCr', num(k), num(k))][int(r, 0, 5)];
  add(() => bin('*', n, one));
  if (a > 0 && a < 1e6) add(() => bin('^', vr('e'), call('ln', n)));
  if (a < 1e6) add(() => call('sqrt', bin('^', n, num(2))));
  if (a > 0 && a < 1e6) add(() => ({ t: 'bind', f: 'int', v: 'x', body: num(1), lo: num(0), hi: n }));
  if (a < 1e5) add(() => bin('/', bin('*', n, num(k)), num(k)));
  if (a < 280) add(() => call('log', bin('^', num(10), n)));
  if (whole && a >= 1 && a <= 5000) add(() => ({ t: 'bind', f: 'sum', v: 'n', body: num(1), lo: num(1), hi: n }));
  if (whole && a >= 1 && a <= 60) add(() => bin('/', call('fact', n), call('fact', num(a - 1))));
  if (whole && a >= 2 && a < 1e6) add(() => call('nCr', n, num(1)));
  if (whole && a >= 2 && a < 1e5) { const b = int(r, 1, Math.min(a - 1, 40)); add(() => bin('+', num(a - b), num(b))); }
  if (whole && a < 1e4) add(() => bin('-', bin('^', bin('+', num(a), num(1)), num(1)), one));
  if (a > 0 && a < 1e4) add(() => bin('/', num(1), bin('/', num(1), n)));
  if (a < 1e4) add(() => ({ t: 'bind', f: 'deriv', v: 'x', body: bin('*', n, vr('x')), lo: num(k), hi: null }));
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const plain = (a: number) => { const s = String(Number(a.toPrecision(10))); return s.replace('+', ''); };

/** Real formulas for scenery. */
export const FAMOUS = ['e^(iπ)+1=0', 'x=(−b+sqrt(b^2−4ac))/(2a)', '∫(x,−∞,∞,e^(−x^2))=sqrt(π)', 'Σ(n,1,∞,1/n^2)=π^2/6', 'a^2+b^2=c^2', 'δ(x,ln(x))=1/x', 'cos(2θ)=1−2sin(θ)^2', 'Σ(k,0,n,nCr(n,k))=2^n', 'e^x=Σ(n,0,∞,x^n/n!)', '∫(x,,,cos(x))=sin(x)', 'logb(a,b)=ln(b)/ln(a)', 'sin(θ)^2+cos(θ)^2=1', 'φ=(1+sqrt(5))/2', 'f=1/(2π)×sqrt(k/m)', 'v^2=u^2+2as', 'A=πr^2'];
