/** Line drawings for keys that stand for a subject. One pen, 24×24, so they sit well on any look's keycaps. */
import React, { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

const GLYPHS = {
  length: 'M3 15.500L15.500 3 21 8.500 8.500 21zM7 11.500l2 2M10 8.500l3 3M13 5.500l2 2', mass: 'M7 9h10l3 11.500H4zM9.200 9a2.800 2.800 0 1 1 5.600 0', temp: 'M10 14V5a2 2 0 1 1 4 0v9a4.200 4.200 0 1 1-4 0zM12 10v7',
  area: 'M4 4h16v16H4zM9 15l6-6M10.500 9H15v4.500', volume: 'M8 3h8M9.500 3v6L4 19a1.500 1.500 0 0 0 1.400 2h13.200a1.500 1.500 0 0 0 1.400-2L14.500 9V3M7 15h10', speed: 'M4.200 18.500a9 9 0 1 1 15.600 0M12 14.500l4-5.500',
  time: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5.500l3.500 2', data: 'M5 6c0-1.700 3.100-3 7-3s7 1.300 7 3-3.100 3-7 3-7-1.300-7-3zM5 6v12c0 1.700 3.100 3 7 3s7-1.300 7-3V6M5 12c0 1.700 3.100 3 7 3s7-1.300 7-3', energy: 'M13 2.500L5 14h6l-1 7.500L18.500 10H12z',
  power: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4.500', pressure: 'M12 3v9M8 8.500l4 4 4-4M4 17h16M4 21h16', force: 'M3 12h9.500M9 8l4 4-4 4M16.500 5H21v14h-4.500z', angle: 'M20.500 19.500H3.500L16 5M10.500 19.500a7.500 7.500 0 0 0-2.200-5.300',
  tip: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', discount: 'M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM7.700 7.700v.1', loan: 'M3 11.500L12 3l9 8.500M5.500 10v11h13V10M10 21v-6h4v6', growth: 'M5 20v-5M11 20v-9M17 20v-6M4 9l5-4 4 2.500L20 3M16 3h4v4',
  calendar: 'M4 5.500h16V21H4zM4 10.500h16M8 3v4.500M16 3v4.500M8 15h.1M12 15h.1M16 15h.1', beads: 'M4 3v18M20 3v18M4 8h16M4 16h16M8.500 5.500v5M12 5.500v5M12 13.500v5M15.500 13.500v5', timer: 'M12 6a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15zM12 10v4M9.500 2.500h5M12 2.500V6', heart: 'M12 20.500C5.500 15.500 3 12 3 8.600 3 5.800 5 4 7.500 4 9.500 4 11.200 5.200 12 7c.8-1.800 2.500-3 4.500-3C19 4 21 5.800 21 8.600c0 3.400-2.500 6.900-9 11.900z',
  search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.300 15.300L21 21', swap: 'M8 20V4.500M4 8.500l4-4 4 4M16 4v15.500M12 15.500l4 4 4-4', list: 'M4 6h16M4 12h16M4 18h16',
} as const;
export type GlyphName = keyof typeof GLYPHS;
export const isGlyph = (s: string): s is GlyphName => s in GLYPHS;
export const Glyph = memo(function Glyph({ name, size, color, bold = 2 }: { name: GlyphName; size: number; color: string; bold?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={GLYPHS[name]} stroke={color} strokeWidth={bold} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>;
});
