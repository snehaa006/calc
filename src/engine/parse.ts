/** Expression text -> syntax tree. */

export type Node =
  | { t: 'num'; v: number; s: string }
  | { t: 'var'; n: string }
  | { t: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Node; b: Node; /** a finished fraction in worked steps */ done?: true }
  | { t: 'neg'; a: Node }
  | { t: 'call'; f: string; args: Node[] }
  | { t: 'user'; f: string; primes: number; args: Node[] }
  | { t: 'bind'; f: 'int' | 'sum' | 'prod' | 'deriv'; v: string; body: Node; lo: Node | null; hi: Node | null }
  | { t: 'cmp'; ops: string[]; args: Node[] }
  | { t: 'tuple'; items: Node[] }
  | { t: 'cond'; body: Node; conds: Node[] };

export class CalcError extends Error {}

export const num = (v: number, s = String(v)): Node => ({ t: 'num', v, s });
export const vr = (n: string): Node => ({ t: 'var', n });
export const bin = (op: '+' | '-' | '*' | '/' | '^', a: Node, b: Node): Node => ({ t: 'bin', op, a, b });
export const neg = (a: Node): Node => ({ t: 'neg', a });
export const call = (f: string, ...args: Node[]): Node => ({ t: 'call', f, args });

/** name -> [min args, max args] */
export const FUNCTIONS: Record<string, [number, number]> = {
  sin: [1, 1], cos: [1, 1], tan: [1, 1], sec: [1, 1], csc: [1, 1], cot: [1, 1],
  asin: [1, 1], acos: [1, 1], atan: [1, 1],
  sinh: [1, 1], cosh: [1, 1], tanh: [1, 1], asinh: [1, 1], acosh: [1, 1], atanh: [1, 1],
  sqrt: [1, 1], cbrt: [1, 1], root: [2, 2],
  ln: [1, 1], log: [1, 1], logb: [2, 2], exp: [1, 1],
  abs: [1, 1], sign: [1, 1], floor: [1, 1], ceil: [1, 1], round: [1, 2],
  gcd: [2, 99], lcm: [2, 99], mod: [2, 2], nCr: [2, 2], nPr: [2, 2],
  min: [1, 99], max: [1, 99], mean: [1, 99], median: [1, 99], stdev: [2, 99],
  re: [1, 1], im: [1, 1], arg: [1, 1], conj: [1, 1],
  rand: [0, 0], randint: [2, 2], gamma: [1, 1], erf: [1, 1],
};
const ALIASES: Record<string, string> = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', sgn: 'sign' };
const INVERSE: Record<string, string> = {
  sin: 'asin', cos: 'acos', tan: 'atan', sinh: 'asinh', cosh: 'acosh', tanh: 'atanh',
};
const BINDERS: Record<string, 'int' | 'sum' | 'prod' | 'deriv'> = { '∫': 'int', 'Σ': 'sum', 'Π': 'prod', 'δ': 'deriv' };
const NAMES = [...Object.keys(FUNCTIONS), ...Object.keys(ALIASES)].sort((a, b) => b.length - a.length);

type Tok = { k: 'num' | 'var' | 'fn' | 'op' | 'end'; s: string };

const SAME: Record<string, string> = { '−': '-', '×': '*', '·': '*', '÷': '/', '[': '(', ']': ')', '∙': '*' };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    const m = /^(\d+\.?\d*|\.\d+)(ᴇ[-−+]?\d+)?/.exec(src.slice(i));
    if (m) {
      if (out[out.length - 1]?.k === 'num') throw new CalcError('That number has too many decimal points');
      out.push({ k: 'num', s: m[0].replace('ᴇ', 'e').replace('−', '-') });
      i += m[0].length;
      continue;
    }
    if (c === '.' || c === 'ᴇ') throw new CalcError(c === '.' ? 'A decimal point needs digits next to it' : 'EXP needs a power after it');
    const word = NAMES.find((n) => src.startsWith(n, i));
    if (word) { out.push({ k: 'fn', s: ALIASES[word] ?? word }); i += word.length; continue; }
    if (src.startsWith('Ans', i)) { out.push({ k: 'var', s: 'Ans' }); i += 3; continue; }
    if (src.startsWith('pi', i)) { out.push({ k: 'var', s: 'π' }); i += 2; continue; }
    if (BINDERS[c]) { out.push({ k: 'fn', s: c }); i++; continue; }
    if (/[A-Za-zα-ω∞]/.test(c)) {
      const sub = /^_\d+/.exec(src.slice(i + 1));
      out.push({ k: 'var', s: c + (sub ? sub[0] : '') });
      i += 1 + (sub ? sub[0].length : 0);
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === '<=' || two === '>=') { out.push({ k: 'op', s: two === '<=' ? '≤' : '≥' }); i += 2; continue; }
    const op = SAME[c] ?? c;
    if ('+-*/^()|,={}<>≤≥!%°\'ⒸⓅ'.includes(op)) { out.push({ k: 'op', s: op }); i++; continue; }
    throw new CalcError(`"${c}" isn't something I can calculate`);
  }
  out.push({ k: 'end', s: '' });
  return out;
}

export type ParseOptions = { fns?: ReadonlySet<string> };

export function parse(src: string, opts: ParseOptions = {}): Node {
  const toks = lex(src);
  const userFns = opts.fns ?? new Set<string>();
  let p = 0;
  let absDepth = 0;
  const peek = () => toks[p];
  const isOp = (s: string) => toks[p].k === 'op' && toks[p].s === s;
  const eat = (s: string) => (isOp(s) ? (p++, true) : false);
  /** Missing closing brackets at the very end are fine, like on a real calculator. */
  const close = (s: string) => {
    if (!eat(s) && peek().k !== 'end') throw new CalcError(`Expected "${s}" before "${peek().s}"`);
  };

  function comparison(): Node {
    const first = sum();
    const ops: string[] = [];
    const args = [first];
    while (peek().k === 'op' && '=<>≤≥'.includes(peek().s)) {
      ops.push(toks[p++].s);
      args.push(sum());
    }
    let out: Node = ops.length ? { t: 'cmp', ops, args } : first;
    if (isOp('{')) {
      p++;
      const conds = [comparison()];
      while (eat(',')) conds.push(comparison());
      close('}');
      if (conds.some((c) => c.t !== 'cmp')) throw new CalcError('Put a condition inside { }, like {x>0}');
      out = { t: 'cond', body: out, conds };
    }
    return out;
  }

  function sum(): Node {
    let a = term();
    while (isOp('+') || isOp('-')) {
      const op = toks[p++].s as '+' | '-';
      a = bin(op, a, term());
    }
    return a;
  }

  const startsOperand = () => {
    const t = peek();
    return t.k === 'num' || t.k === 'var' || t.k === 'fn' || (t.k === 'op' && (t.s === '(' || (t.s === '|' && absDepth === 0)));
  };

  function term(): Node {
    let a = unary();
    for (;;) {
      if (isOp('*') || isOp('/')) {
        const op = toks[p++].s as '*' | '/';
        a = bin(op, a, unary());
      } else if (peek().k === 'fn' && peek().s === 'mod') {
        p++;
        a = call('mod', a, unary());
      } else if (startsOperand()) {
        a = bin('*', a, comb());
      } else return a;
    }
  }

  function unary(): Node {
    if (eat('-')) return neg(unary());
    if (eat('+')) return unary();
    return comb();
  }

  function comb(): Node {
    let a = power();
    while (isOp('Ⓒ') || isOp('Ⓟ')) {
      const f = toks[p++].s === 'Ⓒ' ? 'nCr' : 'nPr';
      a = call(f, a, power());
    }
    return a;
  }

  function power(): Node {
    let a = primary();
    for (;;) {
      if (eat('!')) a = call('fact', a);
      else if (eat('%')) a = call('pct', a);
      else if (eat('°')) a = call('deg', a);
      else if (eat('^')) a = bin('^', a, exponent());
      else return a;
    }
  }

  function exponent(): Node {
    if (eat('-')) return neg(exponent());
    if (eat('+')) return exponent();
    const a = primary();
    return eat('^') ? bin('^', a, exponent()) : a;
  }

  function argList(): (Node | null)[] {
    const args: (Node | null)[] = [];
    if (eat(')')) return args;
    for (;;) {
      args.push(isOp(',') || isOp(')') ? null : comparison());
      if (!eat(',')) break;
    }
    close(')');
    return args;
  }

  function fn(): Node {
    const name = toks[p++].s;
    const binder = BINDERS[name];
    if (binder) {
      if (!eat('(')) throw new CalcError(`${name} needs its boxes filled in`);
      const [v, ...rest] = argList();
      if (!v || v.t !== 'var') throw new CalcError(`${name} needs a variable, like x`);
      const [lo, hi, body] = binder === 'deriv' ? [rest[1] ?? null, null, rest[0]] : [rest[0], rest[1], rest[2]];
      if (!body) throw new CalcError('Fill in the empty box');
      if (binder !== 'deriv' && !lo !== !hi) throw new CalcError(`${name} needs both limits`);
      if ((binder === 'sum' || binder === 'prod') && !lo) throw new CalcError(`${name} needs a start and an end`);
      return { t: 'bind', f: binder, v: v.n, body, lo: lo ?? null, hi: hi ?? null };
    }
    let pow: Node | null = null;
    if (eat('^')) pow = exponent();
    let args: Node[];
    if (eat('(')) {
      const list = argList();
      if (list.some((a) => a === null)) throw new CalcError('Fill in the empty box');
      args = list as Node[];
    } else if (name === 'rand') {
      args = [];
    } else {
      // "sin 2x" reads as sin(2x)
      if (!startsOperand() && !isOp('-')) throw new CalcError(`${name} needs a number after it`);
      let a = isOp('-') ? unary() : power();
      while (startsOperand() && peek().k !== 'fn') a = bin('*', a, power());
      args = [a];
    }
    const [lo, hi] = FUNCTIONS[name];
    if (args.length < lo || args.length > hi) {
      throw new CalcError(args.length === 0 ? `${name} needs a number inside the brackets` : `${name} takes ${lo === hi ? lo : `at least ${lo}`} value${lo === 1 && hi === 1 ? '' : 's'}`);
    }
    if (pow) {
      const minusOne = pow.t === 'neg' && pow.a.t === 'num' && pow.a.v === 1;
      if (minusOne && INVERSE[name]) return call(INVERSE[name], ...args);
      return bin('^', call(name, ...args), pow);
    }
    return call(name, ...args);
  }

  function primary(): Node {
    const t = peek();
    if (t.k === 'num') { p++; return num(Number(t.s), t.s); }
    if (t.k === 'fn') return fn();
    if (t.k === 'var') {
      p++;
      if (userFns.has(t.s)) {
        let primes = 0;
        while (eat("'")) primes++;
        if (eat('(')) {
          const args = argList();
          if (args.some((a) => a === null) || !args.length) throw new CalcError(`${t.s} needs a value inside the brackets`);
          return { t: 'user', f: t.s, primes, args: args as Node[] };
        }
      }
      return vr(t.s);
    }
    if (eat('(')) {
      const depth = absDepth;
      absDepth = 0;
      if (isOp(')')) throw new CalcError('Fill in the empty box');
      const items = [comparison()];
      while (eat(',')) items.push(comparison());
      close(')');
      absDepth = depth;
      return items.length > 1 ? { t: 'tuple', items } : items[0];
    }
    if (eat('|')) {
      absDepth++;
      const a = comparison();
      close('|');
      absDepth--;
      return call('abs', a);
    }
    if (t.k === 'end') {
      const prev = toks[p - 1];
      throw new CalcError(prev ? `Something is missing after "${pretty(prev.s)}"` : 'Type something to calculate');
    }
    throw new CalcError(`"${pretty(t.s)}" can't go there`);
  }

  if (peek().k === 'end') throw new CalcError('Type something to calculate');
  const out = comparison();
  if (peek().k !== 'end') {
    throw new CalcError(isOp(')') ? 'There is an extra ")"' : `"${pretty(peek().s)}" can't go there`);
  }
  return out;
}

const pretty = (s: string) => ({ '*': '×', '/': '÷', '-': '−', 'Ⓒ': 'C', 'Ⓟ': 'P' })[s] ?? s;

/** Rebuild a node with each child mapped. */
export function mapNode(n: Node, f: (c: Node) => Node): Node {
  switch (n.t) {
    case 'num': case 'var': return n;
    case 'bin': return { ...n, a: f(n.a), b: f(n.b) };
    case 'neg': return { ...n, a: f(n.a) };
    case 'call': case 'user': case 'cmp': return { ...n, args: n.args.map(f) };
    case 'tuple': return { ...n, items: n.items.map(f) };
    case 'bind': return { ...n, body: f(n.body), lo: n.lo && f(n.lo), hi: n.hi && f(n.hi) };
    case 'cond': return { ...n, body: f(n.body), conds: n.conds.map(f) };
  }
}

export function children(n: Node): Node[] {
  switch (n.t) {
    case 'num': case 'var': return [];
    case 'bin': return [n.a, n.b];
    case 'neg': return [n.a];
    case 'call': case 'user': case 'cmp': return n.args;
    case 'tuple': return n.items;
    case 'bind': return [n.body, n.lo, n.hi].filter((x): x is Node => !!x);
    case 'cond': return [n.body, ...n.conds];
  }
}

export const CONSTANTS: Record<string, number> = { π: Math.PI, e: Math.E, φ: (1 + Math.sqrt(5)) / 2, '∞': Infinity };

/** Letters that have no value of their own: not constants, not bound by ∫ Σ Π d/dx. */
export function freeVars(n: Node, out = new Set<string>()): Set<string> {
  if (n.t === 'var') {
    if (!(n.n in CONSTANTS) && n.n !== 'i') out.add(n.n);
  } else if (n.t === 'bind') {
    if (n.lo) freeVars(n.lo, out);
    if (n.hi) freeVars(n.hi, out);
    const inner = freeVars(n.body);
    // An indefinite integral, or d/dx with no point, still depends on its variable.
    if (n.lo) inner.delete(n.v);
    inner.forEach((v) => out.add(v));
  } else children(n).forEach((c) => freeVars(c, out));
  return out;
}

export function uses(n: Node, pred: (n: Node) => boolean): boolean {
  return pred(n) || children(n).some((c) => uses(c, pred));
}

export function substitute(n: Node, map: Record<string, Node>): Node {
  if (n.t === 'var') return map[n.n] ?? n;
  if (n.t === 'bind') {
    const { [n.v]: own, ...rest } = map;
    if (!own) return mapNode(n, (c) => substitute(c, map));
    const bound = !!n.lo;
    if (bound) return { ...n, body: substitute(n.body, rest), lo: n.lo && substitute(n.lo, map), hi: n.hi && substitute(n.hi, map) };
    if (own.t === 'var') return { ...n, v: own.n, body: substitute(n.body, map) };
    if (n.f === 'deriv') return { ...n, body: substitute(n.body, rest), lo: own };
    throw new CalcError('Give the integral its limits first');
  }
  return mapNode(n, (c) => substitute(c, map));
}

export type FnDef = { params: string[]; body: Node };

/** Replace calls to user functions with their bodies. */
export function inlineFns(n: Node, fns: Record<string, FnDef>, depth = 0): Node {
  if (depth > 24) throw new CalcError('A function is defined in terms of itself');
  if (n.t === 'user') {
    const def = fns[n.f];
    if (!def) throw new CalcError(`${n.f} isn't defined yet`);
    if (def.params.length !== n.args.length) throw new CalcError(`${n.f} takes ${def.params.length} value${def.params.length > 1 ? 's' : ''}`);
    let body = inlineFns(def.body, fns, depth + 1);
    for (let i = 0; i < n.primes; i++) body = { t: 'bind', f: 'deriv', v: def.params[0], body, lo: null, hi: null };
    const args = n.args.map((a) => inlineFns(a, fns, depth));
    return substitute(body, Object.fromEntries(def.params.map((q, i) => [q, args[i]])));
  }
  return mapNode(n, (c) => inlineFns(c, fns, depth));
}
