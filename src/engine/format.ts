import type { Frac } from './exact';

const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
export const superscript = (n: number | string) => String(n).replace(/[-\d]/g, (c) => SUP[c]);
const group = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export type Notation = 'auto' | 'sci' | 'eng';

export function formatNumber(x: number, digits = 12, notation: Notation = 'auto'): string {
  if (Number.isNaN(x)) return 'undefined';
  if (!isFinite(x)) return x > 0 ? '∞' : '−∞';
  if (x === 0) return '0';
  const minus = x < 0 ? '−' : '';
  const a = Math.abs(x);
  if (notation === 'auto' && a < 1e15 && a >= 1e-6) {
    const r = Number(a.toPrecision(digits));
    if (r < 1e15) {
      const places = Math.max(0, digits - 1 - Math.floor(Math.log10(r)));
      const s = r.toFixed(Math.min(20, places));
      const [w, f = ''] = s.split('.');
      const tail = f.replace(/0+$/, '');
      return minus + group(w) + (tail ? '.' + tail : '');
    }
  }
  let [m, e] = a.toExponential(digits - 1).split('e');
  let exp = Number(e);
  let mant = Number(m);
  if (notation === 'eng') { const r = ((exp % 3) + 3) % 3; mant = Number((mant * 10 ** r).toPrecision(digits)); exp -= r; }
  return `${minus}${mant}×10${superscript(exp)}`;
}

/** Every digit of a big whole number, or null when the plain form already shows it. */
export function allDigits(f: Frac): string | null {
  const s = f.n.toString();
  return f.d === BigInt(1) && s.replace('-', '').length > 12 ? (s[0] === '-' ? '−' + group(s.slice(1)) : group(s)) : null;
}

export function formatExact(f: Frac, digits = 12): string | null {
  if (f.d !== BigInt(1)) return null;
  const s = f.n.toString().replace('-', '');
  if (s.length <= 22) return (f.n < BigInt(0) ? '−' : '') + group(s);
  const m = Number(`${s[0]}.${s.slice(1, 17)}`).toPrecision(digits).replace(/\.?0+$/, '');
  return `${f.n < BigInt(0) ? '−' : ''}${m}×10${superscript(s.length - 1)}`;
}
