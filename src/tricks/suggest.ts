/** Given what someone just calculated, find the hand methods that fit it best. */
import { CalcError, Node, parse } from '../engine/parse';
import { problem, trickById } from './library';

export type Tip = { id: string; args: number[] };
const value = (n: Node): number | null => (n.t === 'num' ? n.v : n.t === 'neg' && n.a.t === 'num' ? -n.a.v : null);
const isTen = (n: number) => /^10*$/.test(String(n));

function candidates(n: Node): Tip[] {
  const tip = (id: string, ...args: number[]): Tip => ({ id, args });
  if (n.t === 'bin') {
    // 8% × 50 and 50 × 8%
    const pct = (x: Node) => (x.t === 'call' && x.f === 'pct' ? value(x.args[0]) : null);
    const pa = pct(n.a), pb = pct(n.b), a = value(n.a), b = value(n.b);
    if (n.op === '*' && pa !== null && b !== null) return [tip('pswap', pa, b), tip('pbuild', pa, b)].slice(b % 25 === 0 && b <= 100 ? 0 : 1);
    if (n.op === '*' && pb !== null && a !== null) return [tip('pbuild', pb, a), tip('pswap', pb, a)];
    if (pb !== null && a !== null) return [tip('pbuild', pb, a)];
    if (a === null || b === null) return [];
    switch (n.op) {
      case '*': {
        const [hi, lo] = a >= b ? [a, b] : [b, a], small = hi < 1000 && lo > 9 && !/[5-9]/.test(`${a}${b}`);
        return [
          ...(a === b ? [tip('sq5', a), tip('sq50', a), tip('sqany', a)] : []), tip('pair10', a, b), ...(lo === 11 ? [tip('eleven', hi)] : hi === 11 ? [tip('eleven', lo)] : []), tip('nines', a, b), tip('nines', b, a), tip('five', hi, lo), tip('five', lo, hi),
          ...(Math.min(a, b) >= 80 ? [tip('near', a, b)] : []), tip('teens', a, b), ...(Math.abs(a - b) <= 12 && ((a + b) / 2) % 10 === 0 ? [tip('middle', a, b)] : []), ...(lo === 9 && hi <= 10 ? [tip('nine', hi)] : []), tip('fists', a, b), ...(small ? [tip('sticks', a, b)] : []),
          ...(lo < 10 ? [tip('leftright', hi, lo)] : []), ...([5, 6, 7, 8, 9, 12].includes(lo) && hi > 99 ? [tip('trachtenberg', hi, lo)] : []), tip('cross', a, b), ...(lo > 9 && lo < 40 ? [tip('peasant', lo, hi)] : []), tip('lattice', a, b),
        ];
      }
      case '+': { const near = (x: number) => { const B = x < 100 ? 10 : 100, g = Math.abs(x - Math.round(x / B) * B); return x > 20 && g > 0 && g <= (B === 10 ? 2 : 5); }; return [...(near(b) ? [tip('round', a, b)] : near(a) ? [tip('round', b, a)] : []), tip('leftadd', a, b)]; }
      case '-': return isTen(a) && a > b && String(b).length === String(a).length - 1 ? [tip('from1000', b), tip('countup', a, b)] : [tip('countup', a, b)];
      case '/': return [tip('div5', a, b), ...(b === 9 ? [tip('div9', a)] : [])];
      case '^': return b === 2 ? [tip('sq5', a), tip('sq50', a), tip('sqany', a), tip('duplex', a)] : [tip('smallx', a, b), ...(Number.isInteger(a) && b > 6 ? [tip('unit', a, b), tip('lasttwo', a, b)] : [])];
    }
  }
  if (n.t === 'call') {
    const x = value(n.args[n.args.length - 1]);
    if (x === null) return [];
    if (n.f === 'sqrt') return [tip('sqrt', x), tip('sqrtapprox', x)];
    if (n.f === 'cbrt' || (n.f === 'root' && value(n.args[0]) === 3)) return [tip('cbrt', x)];
    if (n.f === 'root' && value(n.args[0]) === 5) return [tip('fifth', x)];
    if (n.f === 'log') return [tip('logs', x)];
    if (n.f === 'gcd' && n.args.length === 2) return [tip('hcf', value(n.args[0]) ?? NaN, x)];
    if (n.f === 'fact') return [tip('zeros', x)];
    if ((n.f === 'sin' || n.f === 'cos' || n.f === 'tan')) return [tip('trig', x)];
  }
  return [];
}

export function suggest(text: string, angle: string, most = 3): Tip[] {
  let n: Node;
  try { n = parse(text); } catch (e) { if (e instanceof CalcError) return []; throw e; }
  const seen = new Set<string>();
  return candidates(n).filter((t) => { const k = trickById(t.id)!; if (seen.has(t.id) || problem(k, t.args) || (t.id === 'trig' && angle !== 'deg')) return false; seen.add(t.id); return true; }).slice(0, most);
}
