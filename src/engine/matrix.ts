import { CalcError } from './parse';
import { F0, F1, Frac, fadd, fdiv, fmul, fneg, frac, fnum, isZero, fsub, recognize } from './exact';
import { durandKerner, rrefExact } from './solve';
import type { Node } from './parse';

export type Matrix = Frac[][];
export type MatrixResult = { k: 'matrix'; m: Matrix } | { k: 'number'; n: Node; v: number } | { k: 'list'; items: { re: number; im: number; node: Node | null }[] };

const same = (a: Matrix, b: Matrix) => { if (a.length !== b.length || a[0].length !== b[0].length) throw new CalcError('A and B need to be the same size for this'); };
const square = (a: Matrix) => { if (a.length !== a[0].length) throw new CalcError('This needs a square matrix'); };
const zip = (a: Matrix, b: Matrix, f: (x: Frac, y: Frac) => Frac) => a.map((r, i) => r.map((x, j) => f(x, b[i][j])));
export const identity = (n: number): Matrix => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? F1 : F0)));

export const add = (a: Matrix, b: Matrix) => { same(a, b); return zip(a, b, fadd); };
export const subtract = (a: Matrix, b: Matrix) => { same(a, b); return zip(a, b, fsub); };
export const transpose = (a: Matrix): Matrix => a[0].map((_, j) => a.map((r) => r[j]));
export function multiply(a: Matrix, b: Matrix): Matrix {
  if (a[0].length !== b.length) throw new CalcError(`A has ${a[0].length} column${a[0].length > 1 ? 's' : ''}, so B needs ${a[0].length} row${a[0].length > 1 ? 's' : ''}`);
  return a.map((r) => b[0].map((_, j) => r.reduce((t, x, k) => fadd(t, fmul(x, b[k][j])), F0)));
}
export function determinant(a: Matrix): Frac {
  square(a);
  const m = a.map((r) => [...r]);
  let det = F1;
  for (let c = 0; c < m.length; c++) {
    const p = m.findIndex((r, i) => i >= c && !isZero(r[c]));
    if (p < 0) return F0;
    if (p !== c) { [m[c], m[p]] = [m[p], m[c]]; det = fneg(det); }
    det = fmul(det, m[c][c]);
    for (let i = c + 1; i < m.length; i++) { const k = fdiv(m[i][c], m[c][c]); m[i] = m[i].map((x, j) => fsub(x, fmul(k, m[c][j]))); }
  }
  return det;
}
export function inverse(a: Matrix): Matrix {
  square(a);
  if (isZero(determinant(a))) throw new CalcError("The determinant is 0, so there's no inverse");
  const n = a.length, id = identity(n);
  return rrefExact(a.map((r, i) => [...r, ...id[i]]), n).rows.map((r) => r.slice(n));
}
export const rref = (a: Matrix): Matrix => rrefExact(a).rows;
export const rank = (a: Matrix): number => rrefExact(a).pivots.length;
export const trace = (a: Matrix): Frac => { square(a); return a.reduce((t, r, i) => fadd(t, r[i]), F0); };
export function power(a: Matrix, k: number): Matrix {
  square(a);
  if (!Number.isInteger(k) || Math.abs(k) > 64) throw new CalcError('The power needs to be a whole number up to 64');
  let base = k < 0 ? inverse(a) : a, out = identity(a.length);
  for (let n = Math.abs(k); n; n >>= 1) { if (n & 1) out = multiply(out, base); base = multiply(base, base); }
  return out;
}
/** Characteristic polynomial by Faddeev–LeVerrier, then its roots. */
export function eigenvalues(a: Matrix): { re: number; im: number; node: Node | null }[] {
  square(a);
  const n = a.length, c: Frac[] = [];
  c[n] = F1;
  let m = identity(n);
  for (let k = 1; k <= n; k++) {
    const am = multiply(a, m);
    c[n - k] = fneg(fdiv(trace(am), frac(k)));
    m = am.map((r, i) => r.map((x, j) => (i === j ? fadd(x, c[n - k]) : x)));
  }
  return durandKerner(c.map(fnum)).map((z) => {
    const scale = Math.max(1, Math.abs(z.re));
    const flat = Math.abs(z.im) < 1e-6 * scale;
    const near = Math.round(z.re);
    const re = Math.abs(z.re - near) < 1e-6 * scale && flat && isZero(c.reduceRight((t, q) => fadd(fmul(t, frac(near)), q), F0)) ? near : z.re;
    return { re, im: flat ? 0 : z.im, node: flat ? recognize(re) : null };
  }).sort((p, q) => q.re - p.re || q.im - p.im);
}
