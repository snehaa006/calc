import { CalcError } from './parse';
import { erf, gamma, nCr } from './real';
import { gauss } from './solve';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const median = (s: number[]) => (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2);

export type Summary = { n: number; mean: number; median: number; mode: number[]; min: number; max: number; range: number; sum: number; q1: number; q3: number; iqr: number; sdPop: number; sdSample: number; varPop: number; varSample: number; sumSq: number };

export function summarize(xs: number[]): Summary {
  if (!xs.length) throw new CalcError('Add some numbers first');
  const s = [...xs].sort((a, b) => a - b), n = s.length, mean = sum(s) / n;
  const ss = sum(s.map((x) => (x - mean) ** 2));
  const counts = new Map<number, number>();
  s.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1));
  const top = Math.max(...counts.values());
  const lower = s.slice(0, n >> 1), upper = s.slice((n + 1) >> 1);
  const q1 = n > 1 ? median(lower) : s[0], q3 = n > 1 ? median(upper) : s[0];
  return {
    n, mean, median: median(s), mode: top > 1 && top * counts.size !== n ? [...counts].filter(([, c]) => c === top).map(([x]) => x) : [],
    min: s[0], max: s[n - 1], range: s[n - 1] - s[0], sum: sum(s), q1, q3, iqr: q3 - q1,
    sdPop: Math.sqrt(ss / n), sdSample: n > 1 ? Math.sqrt(ss / (n - 1)) : NaN, varPop: ss / n, varSample: n > 1 ? ss / (n - 1) : NaN, sumSq: sum(s.map((x) => x * x)),
  };
}

export type Model = 'linear' | 'quadratic' | 'exponential' | 'power' | 'log';
export type Fit = { model: Model; coef: number[]; r2: number; r?: number; at: (x: number) => number };

export function regress(xs: number[], ys: number[], model: Model): Fit {
  const need = model === 'quadratic' ? 3 : 2;
  if (new Set(xs).size < need) throw new CalcError(`This fit needs at least ${need} different x values`);
  if ((model === 'exponential' || model === 'power') && ys.some((y) => y <= 0)) throw new CalcError('This fit needs every y above 0');
  if ((model === 'log' || model === 'power') && xs.some((x) => x <= 0)) throw new CalcError('This fit needs every x above 0');
  const X = model === 'log' || model === 'power' ? xs.map(Math.log) : xs;
  const Y = model === 'exponential' || model === 'power' ? ys.map(Math.log) : ys;
  const deg = model === 'quadratic' ? 2 : 1;
  const m = Array.from({ length: deg + 1 }, (_, i) => [...Array.from({ length: deg + 1 }, (_, j) => sum(X.map((x) => x ** (i + j)))), sum(X.map((x, k) => x ** i * Y[k]))]);
  const c = gauss(m);
  if (!c) throw new CalcError("These points don't pin down a curve");
  const at: Record<Model, (x: number) => number> = {
    linear: (x) => c[0] + c[1] * x, quadratic: (x) => c[0] + c[1] * x + c[2] * x * x,
    exponential: (x) => Math.exp(c[0] + c[1] * x), power: (x) => Math.exp(c[0]) * x ** c[1], log: (x) => c[0] + c[1] * Math.log(x),
  };
  const f = at[model], my = sum(ys) / ys.length, tot = sum(ys.map((y) => (y - my) ** 2));
  const r2 = tot === 0 ? 1 : 1 - sum(ys.map((y, i) => (y - f(xs[i])) ** 2)) / tot;
  const coef = model === 'exponential' ? [Math.exp(c[0]), Math.exp(c[1])] : model === 'power' ? [Math.exp(c[0]), c[1]] : c;
  return { model, coef, r2, r: model === 'linear' ? Math.sign(c[1]) * Math.sqrt(Math.max(0, r2)) : undefined, at: f };
}

export const normalPdf = (x: number, m = 0, s = 1) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
export const normalCdf = (x: number, m = 0, s = 1) => { const z = (x - m) / (s * Math.SQRT2); return (1 + erf(z)) / 2; };
export function normalInverse(p: number, m = 0, s = 1): number {
  if (!(p > 0 && p < 1)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
  let lo = -10, hi = 10;
  for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (normalCdf(mid) < p) lo = mid; else hi = mid; }
  return m + s * ((lo + hi) / 2);
}
export const binomialPmf = (k: number, n: number, p: number) => (Number.isInteger(k) && k >= 0 && k <= n ? nCr(n, k) * p ** k * (1 - p) ** (n - k) : 0);
export const binomialCdf = (k: number, n: number, p: number) => { let t = 0; for (let i = 0; i <= Math.min(n, Math.floor(k)); i++) t += binomialPmf(i, n, p); return Math.min(1, t); };
export const poissonPmf = (k: number, l: number) => (Number.isInteger(k) && k >= 0 ? (k < 150 ? (l ** k * Math.exp(-l)) / gamma(k + 1) : 0) : 0);
export const poissonCdf = (k: number, l: number) => { let t = 0; for (let i = 0; i <= Math.floor(k); i++) t += poissonPmf(i, l); return Math.min(1, t); };
