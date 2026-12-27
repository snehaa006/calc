import { Row, Tpl, chars } from '../math/cells';
import { Act } from '../state/fields';
import type { IconName } from '../look/sprites';

export type Look = 'num' | 'fn' | 'op' | 'wipe' | 'go' | 'on';
export type Face = string | Row | { icon: IconName };
export type Do = Act | { do: 'shift' } | { do: 'flip' } | { do: 'hide' } | { do: 'mplus' } | { do: 'mminus' } | { do: 'mclear' } | { do: 'page'; to: 'keys' | 'abc' | 'more' };
export type KeyDef = { face: Face; say: string; act: Do; look?: Look; alt?: { face: Face; say: string; act: Do } };

const sup = (r: Row): Row[number] => ({ f: 'sup', s: [r] });
const box = (f: Tpl, ...s: Row[]): Row => [{ f, s }];
const type = (s: string | Row): Act => ({ do: 'type', cells: typeof s === 'string' ? chars(s) : s });
const word = (w: string): Act => ({ do: 'type', cells: [{ c: w }, { c: '(' }] });
const tpl = (f: Tpl): Act => ({ do: 'tpl', f });
/** Something raised to an empty power, cursor waiting in the exponent. */
const power = (base: string): Act => ({ do: 'type', cells: [...chars(base), sup([])], inside: { path: [[base.length, 0]], pos: 0 } });

const k = (face: Face, say: string, act: Do, alt?: KeyDef['alt'], look?: Look): KeyDef => ({ face, say, act, alt, look });
const a = (face: Face, say: string, act: Do) => ({ face, say, act });
const char = (c: string, say = c, alt?: KeyDef['alt'], look?: Look) => k(c, say, type(c), alt, look);

export const K = {
  shift: k('2nd', 'Second functions', { do: 'shift' }),
  abc: k('abc', 'Letters', { do: 'page', to: 'abc' }),
  more: k('more', 'All functions', { do: 'page', to: 'more' }),
  back: k('123', 'Main keys', { do: 'page', to: 'keys' }),
  left: k({ icon: 'left' }, 'Move left', { do: 'left' }),
  right: k({ icon: 'right' }, 'Move right', { do: 'right' }),
  flip: k('S⇄D', 'Switch between exact and decimal', { do: 'flip' }),
  hide: k({ icon: 'down' }, 'Hide keypad', { do: 'hide' }),

  square: k([{ c: 'x' }, sup(chars('2'))], 'Squared', type([sup(chars('2'))]), a([{ c: 'x' }, sup(chars('3'))], 'Cubed', type([sup(chars('3'))]))),
  power: k([{ c: 'x' }, sup([{ c: 'y' }])], 'To the power of', tpl('sup'), a(box('root', [{ c: 'n' }], [{ c: 'x' }]), 'nth root', tpl('root'))),
  sqrt: k(box('sqrt', [{ c: 'x' }]), 'Square root', tpl('sqrt'), a(box('root', chars('3'), [{ c: 'x' }]), 'Cube root', { do: 'type', cells: box('root', chars('3'), []), inside: { path: [[0, 1]], pos: 0 } })),
  frac: k(box('frac', [{ c: 'a' }], [{ c: 'b' }]), 'Fraction', tpl('frac'), a([{ c: 'x' }, sup(chars('−1'))], 'One over', type([sup(chars('−1'))]))),
  log: k('log', 'Log base 10', word('log'), a([...chars('10'), sup([{ c: 'x' }])], 'Ten to the power', power('10'))),
  ln: k('ln', 'Natural log', word('ln'), a([{ c: 'e' }, sup([{ c: 'x' }])], 'e to the power', power('e'))),
  sin: k('sin', 'Sine', word('sin'), a('sin⁻¹', 'Inverse sine', word('asin'))),
  cos: k('cos', 'Cosine', word('cos'), a('cos⁻¹', 'Inverse cosine', word('acos'))),
  tan: k('tan', 'Tangent', word('tan'), a('tan⁻¹', 'Inverse tangent', word('atan'))),
  pi: k('π', 'Pi', type('π'), a('∞', 'Infinity', type('∞'))),
  e: k([{ c: 'e' }], 'e', type('e'), a([{ c: 'i' }], 'i, the square root of minus one', type('i'))),
  fact: k('n!', 'Factorial', type('!'), a('Σ', 'Sum', tpl('sum'))),
  open: k('(', 'Open bracket', type('('), a('|x|', 'Absolute value', tpl('abs'))),
  close: k(')', 'Close bracket', type(')'), a(',', 'Comma', type(','))),
  pct: k('%', 'Percent', type('%'), a('mod', 'Remainder', { do: 'type', cells: [{ c: 'mod' }] })),
  x: k([{ c: 'x' }], 'x', type('x'), a('=', 'Equals sign', type('='))),
  int: k('∫', 'Integral', tpl('int'), a('d/dx', 'Derivative', tpl('deriv'))),
  ncr: k('nCr', 'Combinations', type('Ⓒ'), a('nPr', 'Permutations', type('Ⓟ'))),

  del: k('DEL', 'Delete', { do: 'del' }, undefined, 'wipe'),
  ac: k('AC', 'Clear', { do: 'clear' }, undefined, 'wipe'),
  times: char('×', 'Times', undefined, 'op'),
  div: char('÷', 'Divided by', undefined, 'op'),
  divFrac: k('÷', 'Divide as a fraction', tpl('frac'), undefined, 'op'),
  plus: char('+', 'Plus', undefined, 'op'),
  minus: char('−', 'Minus', undefined, 'op'),
  dot: char('.', 'Decimal point', undefined, 'num'),
  exp: k('EXP', 'Times ten to the power', type('ᴇ'), undefined, 'num'),
  ans: k('Ans', 'Last answer', { do: 'type', cells: [{ c: 'Ans' }] }, undefined, 'num'),
  comma: char(',', 'Comma', undefined, 'num'),
  equals: char('=', 'Equals sign', undefined, 'num'),
  go: k('=', 'Calculate', { do: 'enter' }, undefined, 'go'),
  enter: k({ icon: 'enter' }, 'Enter', { do: 'enter' }, undefined, 'go'),
};
const letter = (c: string, alt?: KeyDef['alt']): KeyDef => k([{ c }], c, type(c), alt);
const digit = (d: string) => char(d, d, undefined, 'num');

export const numbers = (calc: boolean): KeyDef[][] => [
  [digit('7'), digit('8'), digit('9'), K.del, K.ac],
  [digit('4'), digit('5'), digit('6'), K.times, calc ? K.div : K.divFrac],
  [digit('1'), digit('2'), digit('3'), K.plus, K.minus],
  [digit('0'), K.dot, ...(calc ? [K.exp, K.ans, K.go] : [K.comma, K.equals, K.enter])],
];

export const sciRows: KeyDef[][] = [
  [K.square, K.power, K.sqrt, K.frac, K.log, K.ln],
  [K.sin, K.cos, K.tan, K.pi, K.e, K.fact],
  [K.open, K.close, K.pct, K.x, K.ncr, K.int],
];
export const graphRows: KeyDef[][] = [
  [letter('x', a([{ c: 't' }], 't', type('t'))), letter('y', a([{ c: 'θ' }], 'theta', type('θ'))), letter('a', a([{ c: 'r' }], 'r', type('r'))), K.square, K.power, K.sqrt, k('(', 'Open bracket', type('('), a('{', 'Open condition', type('{'))), k(')', 'Close bracket', type(')'), a('}', 'Close condition', type('}')))],
  [K.sin, K.cos, K.tan, K.ln, K.pi, K.e, k('<', 'Less than', type('<'), a('≤', 'Less than or equal to', type('≤'))), k('>', 'Greater than', type('>'), a('≥', 'Greater than or equal to', type('≥')))],
];
export const algebraRows: KeyDef[][] = [
  [letter('x', a([{ c: 'n' }], 'n', type('n'))), letter('y', a([{ c: 't' }], 't', type('t'))), letter('z', a([{ c: 'a' }], 'a', type('a'))), K.square, K.power, K.sqrt, K.open, K.close],
  [K.sin, K.cos, K.tan, K.ln, K.pi, K.e, k('<', 'Less than', type('<'), a('≤', 'Less than or equal to', type('≤'))), k('>', 'Greater than', type('>'), a('≥', 'Greater than or equal to', type('≥')))],
];
export const numberRows: KeyDef[][] = [[K.square, K.power, K.sqrt, K.pi, K.e, K.pct, K.open, K.close]];
export const hexRows: KeyDef[][] = [[...'ABCDEF'].map((c) => char(c))];

const upper = (c: string) => letter(c, a([{ c: c.toUpperCase() }], `capital ${c}`, type(c.toUpperCase())));
export const letterRows: KeyDef[][] = ['abcdefghi', 'jklmnopqr', 'stuvwxyzθ'].map((r) => [...r].map((c) => (c === 'θ' ? letter(c, a([{ c: 'φ' }], 'golden ratio', type('φ'))) : upper(c))));

const w = (name: string, say: string, face: Face = name) => k(face, say, word(name));
const value = (face: string, say: string, digits: string, exp?: number): KeyDef => k(face, say, type([...chars(digits), ...(exp === undefined ? [] : chars(`ᴇ${String(exp).replace('-', '−')}`))]));

export const catalog: { title: string; keys: KeyDef[] }[] = [
  { title: 'Calculus', keys: [k('∫', 'Integral', tpl('int')), k('d/dx', 'Derivative', tpl('deriv')), k('Σ', 'Sum', tpl('sum')), k('Π', 'Product', tpl('prod')), k('∞', 'Infinity', type('∞'))] },
  { title: 'Roots and logs', keys: [k(box('logb', [{ c: 'b' }], [{ c: 'x' }]), 'Log with any base', tpl('logb')), k(box('root', [{ c: 'n' }], [{ c: 'x' }]), 'nth root', tpl('root')), w('exp', 'e to the power'), k('|x|', 'Absolute value', tpl('abs'))] },
  { title: 'Trig', keys: [w('sec', 'Secant'), w('csc', 'Cosecant'), w('cot', 'Cotangent'), w('sinh', 'Hyperbolic sine'), w('cosh', 'Hyperbolic cosine'), w('tanh', 'Hyperbolic tangent'), w('asinh', 'Inverse hyperbolic sine', 'sinh⁻¹'), w('acosh', 'Inverse hyperbolic cosine', 'cosh⁻¹'), w('atanh', 'Inverse hyperbolic tangent', 'tanh⁻¹'), k('°', 'Degrees', type('°'))] },
  { title: 'Whole numbers', keys: [w('gcd', 'Greatest common divisor'), w('lcm', 'Least common multiple'), k('mod', 'Remainder', { do: 'type', cells: [{ c: 'mod' }] }), w('floor', 'Round down'), w('ceil', 'Round up'), w('round', 'Round'), w('sign', 'Sign')] },
  { title: 'Lists', keys: [w('mean', 'Mean'), w('median', 'Median'), w('stdev', 'Standard deviation'), w('min', 'Smallest'), w('max', 'Largest'), k(',', 'Comma', type(','))] },
  { title: 'Complex', keys: [letter('i'), w('re', 'Real part'), w('im', 'Imaginary part'), w('arg', 'Angle of a complex number'), w('conj', 'Conjugate')] },
  { title: 'Random and special', keys: [k('rand', 'Random between 0 and 1', { do: 'type', cells: [{ c: 'rand' }] }), w('randint', 'Random whole number'), w('gamma', 'Gamma function'), w('erf', 'Error function')] },
  { title: 'Memory', keys: [k('M+', 'Add to memory', { do: 'mplus' }), k('M−', 'Subtract from memory', { do: 'mminus' }), k('MR', 'Recall memory', type('M')), k('MC', 'Clear memory', { do: 'mclear' })] },
  { title: 'Compare', keys: ['=', '<', '>', '≤', '≥'].map((c) => char(c)) },
  { title: 'Science constants', keys: [value('c', 'Speed of light, m/s', '299792458'), value('g', 'Gravity, m/s²', '9.80665'), value('G', 'Gravitational constant', '6.6743', -11), value('h', 'Planck constant', '6.62607015', -34), value('Nₐ', 'Avogadro number', '6.02214076', 23), value('R', 'Gas constant', '8.314462618'), value('kB', 'Boltzmann constant', '1.380649', -23), value('qₑ', 'Electron charge', '1.602176634', -19), value('mₑ', 'Electron mass, kg', '9.1093837015', -31), value('mₚ', 'Proton mass, kg', '1.67262192369', -27), value('ε₀', 'Vacuum permittivity', '8.8541878128', -12)] },
];
