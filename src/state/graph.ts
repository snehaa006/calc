import { createStore } from './store';
import { dropDoc, focusField, setRow } from './fields';
import { typed } from '../math/editor';
import type { View } from '../engine/graph';

export type Slider = { v: number; min: number; max: number };
export type Curve = { id: string; color: number; hidden?: boolean };
type State = { curves: Curve[]; sliders: Record<string, Slider>; view: View; next: number };

export const homeView: View = { cx: 0, cy: 0, scale: 32 };
export const graphStore = createStore<State>(
  { curves: [{ id: 'g1', color: 0 }], sliders: {}, view: homeView, next: 2 },
  { key: 'graph', pick: (s) => s },
);

export function addCurve(text = '', focus = true) {
  const { curves, next } = graphStore.get();
  const id = `g${next}`;
  if (text) setRow(id, typed(text));
  graphStore.set({ curves: [...curves, { id, color: (next - 1) % 6 }], next: next + 1 });
  if (focus) focusField(id, 'graph');
  return id;
}
export function removeCurve(id: string) {
  graphStore.set((s) => ({ curves: s.curves.filter((c) => c.id !== id) }));
  dropDoc(id);
  if (!graphStore.get().curves.length) addCurve('', false);
}

export type Example = { name: string; lines: string[]; sliders?: Record<string, Slider>; view?: View };
export const EXAMPLES: Example[] = [
  { name: 'Moving wave', lines: ['y=asin(bx+c)', 'y=acos(bx−c)'], sliders: { a: { v: 2, min: 0, max: 4 }, b: { v: 1.5, min: 0, max: 5 }, c: { v: 0, min: 0, max: 12 } } },
  { name: 'Heart', lines: ['x^2 +(y−abs(x)^2/3  )^2 =4', '(2x)^2 +(2y−abs(2x)^2/3  )^2 ≤4'], view: { cx: 0, cy: 0.6, scale: 60 } },
  { name: 'Rose', lines: ['r=4cos(kθ)', 'r=2cos(kθ)'], sliders: { k: { v: 4, min: 1, max: 9 } }, view: { cx: 0, cy: 0, scale: 36 } },
  { name: 'Butterfly', lines: ['r=e^sin(θ) −2cos(4θ)+sin((2θ−π)/24 )^5 '], view: { cx: 0, cy: 0.6, scale: 42 } },
  { name: 'Lissajous', lines: ['(4sin(at+d),4sin(bt))'], sliders: { a: { v: 3, min: 1, max: 9 }, b: { v: 4, min: 1, max: 9 }, d: { v: 0.8, min: 0, max: 6.3 } }, view: { cx: 0, cy: 0, scale: 36 } },
  { name: 'Spiral', lines: ['r=aθ'], sliders: { a: { v: 0.15, min: 0.02, max: 0.6 } }, view: { cx: 0, cy: 0, scale: 32 } },
  { name: 'Ripple rings', lines: ['sin(x^2 +y^2 )=cos(xy)'], view: { cx: 0, cy: 0, scale: 62 } },
  { name: 'Parabola and line', lines: ['y=x^2 −2x−3', 'y=x+1'], view: { cx: 1, cy: 0, scale: 32 } },
  { name: 'Shaded region', lines: ['y>x^2 −4', 'y<x+1'] },
];
export function loadExample(e: Example) {
  graphStore.get().curves.forEach((c) => dropDoc(c.id));
  const start = graphStore.get().next;
  e.lines.forEach((l, i) => setRow(`g${start + i}`, typed(l)));
  graphStore.set({ curves: e.lines.map((_, i) => ({ id: `g${start + i}`, color: i % 6 })), next: start + e.lines.length, sliders: e.sliders ?? {}, view: e.view ?? homeView });
}
