/** The small tables that make every other trick faster. */
import React from 'react';
import { View } from 'react-native';
import { Label, Panel } from '../components/ui';
import { useTheme } from '../look/theme';

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', up = (n: number) => String(n).split('').map((c) => SUP[+c]).join('');
const TABLES: { name: string; why?: string; cells: [string, string][] }[] = [
  { name: 'Close enough', why: 'Good to about 1%, which is all most physics options need.', cells: [['π²', '≈ 10 (9.87)'], ['g', '≈ π² ≈ 10'], ['√2', '1.414'], ['√3', '1.732'], ['√5', '2.236'], ['√7', '2.646'], ['√10', '3.162'], ['e', '2.718'], ['1/e', '0.368'], ['ln 2', '0.693'], ['ln 10', '2.303'], ['π/180', '0.01745'], ['1 rad', '57.3°'], ['sin x', '≈ x (small, radians)']] },
  { name: 'Logs to base 10', why: 'Everything else is built from these.', cells: [['log 2', '0.301'], ['log 3', '0.477'], ['log 4', '0.602'], ['log 5', '0.699'], ['log 6', '0.778'], ['log 7', '0.845'], ['log 8', '0.903'], ['log 9', '0.954']] },
  { name: 'Fractions as percent', cells: [['1/2', '50%'], ['1/3', '33.33%'], ['1/4', '25%'], ['1/5', '20%'], ['1/6', '16.67%'], ['1/7', '14.29%'], ['1/8', '12.5%'], ['1/9', '11.11%'], ['1/11', '9.09%'], ['1/12', '8.33%'], ['3/8', '37.5%'], ['5/8', '62.5%'], ['7/8', '87.5%']] },
  { name: 'Squares to 30', cells: range(1, 30).map((n) => [`${n}²`, String(n * n)]) },
  { name: 'Cubes to 15', cells: range(1, 15).map((n) => [`${n}³`, String(n ** 3)]) },
  { name: 'Powers of 2', why: '2¹⁰ is about 1000. That alone settles a lot of questions.', cells: range(1, 16).map((n) => [`2${up(n)}`, String(2 ** n)]) },
  { name: 'Factorials', cells: range(1, 10).map((n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return [`${n}!`, f.toLocaleString('en-US')]; }) },
  { name: 'Pythagorean triples', why: 'Spot one and the square root disappears.', cells: [['3, 4', '5'], ['5, 12', '13'], ['8, 15', '17'], ['7, 24', '25'], ['20, 21', '29'], ['9, 40', '41'], ['12, 35', '37']] },
  { name: 'Exact trig', cells: [['sin 30°', '1/2'], ['sin 45°', '√2/2'], ['sin 60°', '√3/2'], ['tan 30°', '1/√3'], ['tan 45°', '1'], ['tan 60°', '√3'], ['sin 15°', '(√6−√2)/4'], ['cos 15°', '(√6+√2)/4'], ['tan 15°', '2−√3'], ['sin 18°', '(√5−1)/4'], ['cos 36°', '(√5+1)/4'], ['sin 37°', '≈ 3/5'], ['sin 53°', '≈ 4/5']] },
];

export function ByHeart() {
  const t = useTheme();
  return <>{TABLES.map((x) => <Panel key={x.name}><Label bold size={18}>{x.name}</Label>{x.why ? <Label dim size={14}>{x.why}</Label> : null}<View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>{x.cells.map(([a, b]) => <View key={a} style={{ paddingHorizontal: 9, paddingVertical: 5, margin: 3, borderRadius: 8, borderWidth: 1, borderColor: t.line, flexDirection: 'row', gap: 8 }}><Label dim size={15}>{a}</Label><Label bold size={15}>{b}</Label></View>)}</View></Panel>)}</>;
}
