/** Every unit as [name, symbol, size in the base unit]; temperature carries an offset too. */
export type Unit = { id: string; name: string; to: number; shift?: number };
export type Category = { id: string; name: string; units: Unit[]; start: [string, string] };
const u = (id: string, name: string, to: number, shift?: number): Unit => ({ id, name, to, shift });

export const CATEGORIES: Category[] = [
  { id: 'length', name: 'Length', start: ['km', 'mi'], units: [u('nm', 'Nanometres', 1e-9), u('µm', 'Micrometres', 1e-6), u('mm', 'Millimetres', 1e-3), u('cm', 'Centimetres', 0.01), u('m', 'Metres', 1), u('km', 'Kilometres', 1000), u('in', 'Inches', 0.0254), u('ft', 'Feet', 0.3048), u('yd', 'Yards', 0.9144), u('mi', 'Miles', 1609.344), u('nmi', 'Nautical miles', 1852), u('ly', 'Light years', 9460730472580800)] },
  { id: 'mass', name: 'Weight', start: ['kg', 'lb'], units: [u('mg', 'Milligrams', 1e-6), u('g', 'Grams', 1e-3), u('kg', 'Kilograms', 1), u('t', 'Tonnes', 1000), u('oz', 'Ounces', 0.028349523125), u('lb', 'Pounds', 0.45359237), u('st', 'Stone', 6.35029318), u('tola', 'Tola', 0.0116638038), u('q', 'Quintals', 100)] },
  { id: 'temp', name: 'Temperature', start: ['°C', '°F'], units: [u('°C', 'Celsius', 1, 273.15), u('°F', 'Fahrenheit', 5 / 9, 459.67 * (5 / 9)), u('K', 'Kelvin', 1, 0)] },
  { id: 'area', name: 'Area', start: ['m²', 'ft²'], units: [u('cm²', 'Square centimetres', 1e-4), u('m²', 'Square metres', 1), u('km²', 'Square kilometres', 1e6), u('ha', 'Hectares', 1e4), u('acre', 'Acres', 4046.8564224), u('in²', 'Square inches', 0.00064516), u('ft²', 'Square feet', 0.09290304), u('yd²', 'Square yards', 0.83612736), u('mi²', 'Square miles', 2589988.110336)] },
  { id: 'volume', name: 'Volume', start: ['L', 'gal'], units: [u('mL', 'Millilitres', 1e-3), u('L', 'Litres', 1), u('m³', 'Cubic metres', 1000), u('tsp', 'Teaspoons (US)', 0.00492892159375), u('tbsp', 'Tablespoons (US)', 0.01478676478125), u('cup', 'Cups (US)', 0.2365882365), u('fl oz', 'Fluid ounces (US)', 0.0295735295625), u('pt', 'Pints (US)', 0.473176473), u('gal', 'Gallons (US)', 3.785411784), u('gal UK', 'Gallons (UK)', 4.54609), u('ft³', 'Cubic feet', 28.316846592)] },
  { id: 'speed', name: 'Speed', start: ['km/h', 'mph'], units: [u('m/s', 'Metres per second', 1), u('km/h', 'Kilometres per hour', 1 / 3.6), u('mph', 'Miles per hour', 0.44704), u('kn', 'Knots', 1852 / 3600), u('ft/s', 'Feet per second', 0.3048), u('c', 'Speed of light', 299792458)] },
  { id: 'time', name: 'Time', start: ['h', 'min'], units: [u('ms', 'Milliseconds', 1e-3), u('s', 'Seconds', 1), u('min', 'Minutes', 60), u('h', 'Hours', 3600), u('d', 'Days', 86400), u('wk', 'Weeks', 604800), u('mo', 'Months (average)', 2629746), u('yr', 'Years (average)', 31556952)] },
  { id: 'data', name: 'Data', start: ['GB', 'MB'], units: [u('bit', 'Bits', 0.125), u('B', 'Bytes', 1), u('kB', 'Kilobytes', 1e3), u('MB', 'Megabytes', 1e6), u('GB', 'Gigabytes', 1e9), u('TB', 'Terabytes', 1e12), u('KiB', 'Kibibytes', 1024), u('MiB', 'Mebibytes', 1048576), u('GiB', 'Gibibytes', 1073741824), u('TiB', 'Tebibytes', 1099511627776)] },
  { id: 'energy', name: 'Energy', start: ['kcal', 'kJ'], units: [u('J', 'Joules', 1), u('kJ', 'Kilojoules', 1e3), u('cal', 'Calories', 4.184), u('kcal', 'Kilocalories', 4184), u('Wh', 'Watt hours', 3600), u('kWh', 'Kilowatt hours', 3.6e6), u('eV', 'Electronvolts', 1.602176634e-19), u('BTU', 'British thermal units', 1055.05585262)] },
  { id: 'power', name: 'Power', start: ['kW', 'hp'], units: [u('W', 'Watts', 1), u('kW', 'Kilowatts', 1e3), u('MW', 'Megawatts', 1e6), u('hp', 'Horsepower', 745.69987158227022), u('PS', 'Metric horsepower', 735.49875)] },
  { id: 'pressure', name: 'Pressure', start: ['bar', 'psi'], units: [u('Pa', 'Pascals', 1), u('kPa', 'Kilopascals', 1e3), u('bar', 'Bar', 1e5), u('atm', 'Atmospheres', 101325), u('psi', 'Pounds per square inch', 6894.757293168), u('mmHg', 'Millimetres of mercury', 133.322387415)] },
  { id: 'force', name: 'Force', start: ['N', 'kgf'], units: [u('N', 'Newtons', 1), u('kN', 'Kilonewtons', 1e3), u('dyn', 'Dynes', 1e-5), u('kgf', 'Kilogram-force', 9.80665), u('lbf', 'Pound-force', 4.4482216152605)] },
  { id: 'angle', name: 'Angle', start: ['°', 'rad'], units: [u('°', 'Degrees', Math.PI / 180), u('rad', 'Radians', 1), u('grad', 'Gradians', Math.PI / 200), u('′', 'Arcminutes', Math.PI / 10800), u('″', 'Arcseconds', Math.PI / 648000), u('turn', 'Turns', 2 * Math.PI)] },
];

export function convert(x: number, from: Unit, to: Unit): number {
  const y = (x * from.to + (from.shift ?? 0) - (to.shift ?? 0)) / to.to;
  // 1 km → m should be 1000, and 0 °C → °F should be 32
  return Number(y.toPrecision(13));
}

/* ---------- Whole numbers in other bases ---------- */

export const BASES = [{ id: 10, name: 'Decimal' }, { id: 2, name: 'Binary' }, { id: 8, name: 'Octal' }, { id: 16, name: 'Hex' }] as const;
export function parseBase(s: string, base: number): bigint | null {
  const t = s.toLowerCase().replace(/\s/g, '');
  if (!t) return null;
  const minus = t[0] === '-' || t[0] === '−';
  let n = BigInt(0);
  for (const c of minus ? t.slice(1) : t) { const d = parseInt(c, 36); if (!(d < base)) return null; n = n * BigInt(base) + BigInt(d); }
  return minus ? -n : n;
}
export function showBase(n: bigint, base: number): string {
  const s = (n < BigInt(0) ? -n : n).toString(base).toUpperCase();
  const g = base === 10 ? 3 : base === 8 ? 3 : 4, sep = base === 10 ? ',' : ' ';
  return (n < BigInt(0) ? '−' : '') + s.replace(new RegExp(`\\B(?=(\\w{${g}})+(?!\\w))`, 'g'), sep);
}

/* ---------- Money ---------- */

export const emi = (principal: number, yearly: number, months: number) => { const r = yearly / 1200; return r === 0 ? principal / months : (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1); };
export const compound = (principal: number, yearly: number, years: number, perYear: number) => principal * (1 + yearly / 100 / perYear) ** (perYear * years);
/** Value of a fixed monthly deposit (SIP), paid at the start of each month. */
export const sip = (monthly: number, yearly: number, years: number) => { const r = yearly / 1200, n = years * 12; return r === 0 ? monthly * n : (monthly * ((1 + r) ** n - 1) * (1 + r)) / r; };
