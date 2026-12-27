/** Complex evaluation, used when a calculation leaves the real line: √−4, i², ln(−1)… */
import { CalcError, CONSTANTS, Node, inlineFns } from './parse';
import { Env, RAD, REAL, compile } from './real';

export type Cx = { re: number; im: number };
const c = (re: number, im = 0): Cx => ({ re: re + 0, im: im + 0 }); // + 0 clears −0, which would flip ln's sign
const add = (a: Cx, b: Cx) => c(a.re + b.re, a.im + b.im);
const sub = (a: Cx, b: Cx) => c(a.re - b.re, a.im - b.im);
export const mul = (a: Cx, b: Cx) => c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const div = (a: Cx, b: Cx) => {
  const d = b.re * b.re + b.im * b.im;
  return d === 0 ? c(NaN, NaN) : c((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
const exp = (a: Cx) => { const r = Math.exp(a.re); return c(r * Math.cos(a.im), r * Math.sin(a.im)); };
const ln = (a: Cx) => c(Math.log(Math.hypot(a.re, a.im)), Math.atan2(a.im, a.re));
const sqrt = (a: Cx) => {
  if (a.im === 0) return a.re >= 0 ? c(Math.sqrt(a.re)) : c(0, Math.sqrt(-a.re));
  const m = Math.hypot(a.re, a.im), re = Math.sqrt((m + a.re) / 2);
  return c(re, (Math.sign(a.im) || 1) * Math.sqrt((m - a.re) / 2));
};
const pow = (a: Cx, b: Cx): Cx => {
  if (b.im === 0 && Number.isInteger(b.re) && Math.abs(b.re) <= 1024) {
    let n = Math.abs(b.re), base = a, out = c(1);
    while (n) { if (n & 1) out = mul(out, base); base = mul(base, base); n >>= 1; }
    return b.re < 0 ? div(c(1), out) : out;
  }
  if (a.re === 0 && a.im === 0) return b.re > 0 ? c(0) : c(NaN, NaN);
  if (b.re === 0.5 && b.im === 0) return sqrt(a);
  return exp(mul(b, ln(a)));
};
const I = c(0, 1), ONE = c(1);
const scale = (a: Cx, k: number) => c(a.re * k, a.im * k);
const sin = (a: Cx) => c(Math.sin(a.re) * Math.cosh(a.im), Math.cos(a.re) * Math.sinh(a.im));
const cos = (a: Cx) => c(Math.cos(a.re) * Math.cosh(a.im), -Math.sin(a.re) * Math.sinh(a.im));
const asin = (a: Cx) => mul(c(0, -1), ln(add(mul(I, a), sqrt(sub(ONE, mul(a, a))))));
const atan = (a: Cx) => mul(c(0, 0.5), sub(ln(sub(ONE, mul(I, a))), ln(add(ONE, mul(I, a)))));

export function evalComplex(node: Node, env: Env): Cx {
  const k = RAD[env.angle];
  const run = (n: Node, s: Record<string, Cx>): Cx => {
    switch (n.t) {
      case 'num': return c(n.v);
      case 'var':
        if (s[n.n]) return s[n.n];
        if (n.n in env.vars) return c(env.vars[n.n]);
        if (n.n === 'i') return I;
        if (n.n in CONSTANTS) return c(CONSTANTS[n.n]);
        throw new CalcError(`${n.n} has no value yet`);
      case 'neg': return scale(run(n.a, s), -1);
      case 'bin': {
        const a = run(n.a, s);
        if (n.b.t === 'call' && n.b.f === 'pct' && (n.op === '+' || n.op === '-')) {
          const part = scale(mul(a, run(n.b.args[0], s)), 0.01);
          return n.op === '+' ? add(a, part) : sub(a, part);
        }
        const b = run(n.b, s);
        return n.op === '+' ? add(a, b) : n.op === '-' ? sub(a, b) : n.op === '*' ? mul(a, b) : n.op === '/' ? div(a, b) : pow(a, b);
      }
      case 'call': {
        const args = n.args.map((x) => run(x, s));
        const [z, w] = args;
        switch (n.f) {
          case 're': return c(z.re);
          case 'im': return c(z.im);
          case 'conj': return c(z.re, -z.im);
          case 'abs': return c(Math.hypot(z.re, z.im));
          case 'arg': return c(Math.atan2(z.im, z.re) / k);
          case 'sqrt': return sqrt(z);
          case 'ln': return ln(z);
          case 'log': return scale(ln(z), 1 / Math.LN10);
          case 'logb': return div(ln(w), ln(z));
          case 'exp': return exp(z);
          case 'root': return pow(w, div(ONE, z));
          case 'pct': return scale(z, 0.01);
          case 'sin': if (z.im) return sin(scale(z, k)); break;
          case 'cos': if (z.im) return cos(scale(z, k)); break;
          case 'tan': if (z.im) return div(sin(scale(z, k)), cos(scale(z, k))); break;
          case 'asin': return scale(asin(z), 1 / k);
          case 'acos': return scale(sub(c(Math.PI / 2), asin(z)), 1 / k);
          case 'atan': return scale(atan(z), 1 / k);
          case 'sinh': return scale(sub(exp(z), exp(scale(z, -1))), 0.5);
          case 'cosh': return scale(add(exp(z), exp(scale(z, -1))), 0.5);
          case 'tanh': { const p = exp(z), q = exp(scale(z, -1)); return div(sub(p, q), add(p, q)); }
          case 'asinh': return ln(add(z, sqrt(add(mul(z, z), ONE))));
          case 'acosh': return ln(add(z, mul(sqrt(add(z, ONE)), sqrt(sub(z, ONE)))));
          case 'atanh': return scale(ln(div(add(ONE, z), sub(ONE, z))), 0.5);
        }
        if (args.some((x) => Math.abs(x.im) > 1e-14)) throw new CalcError(`${n.f} only works with real numbers`);
        return c(REAL[n.f](args.map((x) => x.re), env.angle));
      }
      case 'bind': {
        if (n.f === 'sum' || n.f === 'prod') {
          const lo = run(n.lo!, s).re, hi = run(n.hi!, s).re;
          if (hi - lo > 1e5) throw new CalcError('That is too many terms');
          let out = n.f === 'sum' ? c(0) : ONE;
          for (let i = lo; i <= hi; i++) { const x = run(n.body, { ...s, [n.v]: c(i) }); out = n.f === 'sum' ? add(out, x) : mul(out, x); }
          return out;
        }
        return c(compile(n, env)({}));
      }
      case 'tuple': throw new CalcError('Points like (1, 2) belong on the graph');
      default: return c(compile(n, env)({}));
    }
  };
  const z = run(inlineFns(node, env.fns), {});
  const m = Math.max(Math.abs(z.re), Math.abs(z.im));
  const tidy = (x: number) => (Math.abs(x) < 1e-14 * m ? 0 : x);
  return c(tidy(z.re), tidy(z.im));
}
