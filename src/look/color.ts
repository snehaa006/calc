const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
export const mix = (a: string, b: string, k: number) => '#' + rgb(a).map((x, i) => hex(x + (rgb(b)[i] - x) * k)).join('');
const lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const isDark = (h: string) => contrast(h, '#FFFFFF') > contrast(h, '#111111');

/** `wish` if it reads clearly on `on`, else the nearest shade of it that does. */
export function readable(on: string, wish?: string, need = 4.6): string {
  const end = contrast(on, '#FFFFFF') >= contrast(on, '#101418') ? '#FFFFFF' : '#101418';
  if (!wish) return end;
  for (let k = 0; k <= 1; k += 0.1) { const c = mix(wish, end, k); if (contrast(c, on) >= need) return c; }
  return end;
}

/**
 * A colour by lightness (0–1), strength (0–0.3) and hue (degrees) in OKLCH, where equal steps look
 * equal. Colours a screen can't show are weakened until it can, keeping their lightness and hue.
 */
export function tone(l: number, c: number, h: number): string {
  const a = (h * Math.PI) / 180;
  for (let k = c; ; k -= 0.01) {
    const s = Math.max(0, k), A = s * Math.cos(a), B = s * Math.sin(a);
    const L = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3, M = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3, S = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const lin = [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
    if (s === 0 || lin.every((v) => v >= -0.002 && v <= 1.002)) return '#' + lin.map((v) => { const x = Math.max(0, Math.min(1, v)); return hex((x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055) * 255); }).join('');
  }
}

/** The hue of a colour in degrees, on the same wheel as `tone`. */
export function hueOf(h: string): number {
  const [r, g, b] = rgb(h).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const L = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), M = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), S = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return ((Math.atan2(0.0259040371 * L + 0.7827717662 * M - 0.808675766 * S, 1.9779984951 * L - 2.428592205 * M + 0.4505937099 * S) * 180) / Math.PI + 360) % 360;
}
