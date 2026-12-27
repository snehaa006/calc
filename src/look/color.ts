const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, k: number) => '#' + rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * k).toString(16).padStart(2, '0')).join('');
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
