/** Every colour and font the app uses. A new look is a new Theme object, nothing else changes. */
import { createContext, useContext } from 'react';

export type KeyLook = { face: string; edge: string; ink: string; alt: string };
export type Theme = {
  name: string;
  body: string; panel: string; line: string; ink: string; dim: string; accent: string; onAccent: string;
  lcd: string; lcdInk: string; lcdDim: string; lcdLine: string;
  paper: string; grid: string; gridStrong: string; axis: string;
  keys: Record<'num' | 'fn' | 'op' | 'wipe' | 'go' | 'on', KeyLook>;
  plots: string[];
  font: { regular: string; medium: string; bold: string; math: string; mathRoman: string };
};

export const light: Theme = {
  name: 'Light',
  body: '#EDEFEA', panel: '#FFFFFF', line: '#D3D9CE', ink: '#17231B', dim: '#566358', accent: '#CF4317', onAccent: '#FFFFFF',
  lcd: '#D6E1C9', lcdInk: '#15211A', lcdDim: '#4F5F4E', lcdLine: '#BCCAAC',
  paper: '#FFFFFF', grid: '#EDF0EA', gridStrong: '#D5DBD0', axis: '#6B776C',
  keys: {
    num: { face: '#FFFFFF', edge: '#C9D0C4', ink: '#17231B', alt: '#566358' },
    fn: { face: '#DFE4DA', edge: '#BCC5B6', ink: '#17231B', alt: '#B23A12' },
    op: { face: '#CBDABB', edge: '#A5B892', ink: '#17231B', alt: '#B23A12' },
    wipe: { face: '#E2572A', edge: '#A93A15', ink: '#FFFFFF', alt: '#FFFFFF' },
    go: { face: '#1F4B36', edge: '#0F2C1E', ink: '#FFFFFF', alt: '#FFFFFF' },
    on: { face: '#17231B', edge: '#000000', ink: '#FFFFFF', alt: '#FFFFFF' },
  },
  plots: ['#D33B2C', '#2562C4', '#C77700', '#7A3FC4', '#1C8A57', '#17231B'],
  font: { regular: 'Rubik_400Regular', medium: 'Rubik_500Medium', bold: 'Rubik_600SemiBold', math: 'STIXTwoText_400Regular_Italic', mathRoman: 'STIXTwoText_400Regular' },
};

export const ThemeContext = createContext<Theme>(light);
export const useTheme = () => useContext(ThemeContext);
