import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { blur, fields, press } from '../state/fields';
import { useStore } from '../state/store';
import { useTheme } from '../look/theme';
import { Key } from './Key';
import { K, KeyDef, algebraRows, catalog, graphRows, hexRows, letterRows, numberRows, numbers, sciRows } from './keys';
import { flipLast, memory } from '../state/calc';

const GAP = 6;

/** The one keypad every screen shares. Its top rows change with the kind of field in focus. */
export function Keypad() {
  const t = useTheme();
  const kind = useStore(fields, (s) => s.kind);
  const [shifted, setShifted] = useState(false);
  const [page, setPage] = useState<'keys' | 'abc' | 'more'>('keys');
  useEffect(() => { setPage('keys'); setShifted(false); }, [kind]);
  const { height, width: full } = useWindowDimensions();
  const width = Math.min(520, full) - 16;
  const inset = useSafeAreaInsets();
  const room = height - inset.top - inset.bottom;
  const calc = kind === 'calc';
  const big = Math.round(Math.max(34, Math.min(58, room * (calc ? 0.066 : 0.056))));
  const small = Math.round(Math.max(28, Math.min(42, room * 0.046)));

  const onPress = useCallback((def: KeyDef, useAlt: boolean) => {
    const act = useAlt && def.alt ? def.alt.act : def.act;
    if (act.do === 'shift') { setShifted((s) => !s); return; }
    if (act.do === 'page') { setPage(act.to); setShifted(false); return; }
    setShifted(false);
    if (act.do === 'hide') blur();
    else if (act.do === 'flip') flipLast();
    else if (act.do === 'mplus' || act.do === 'mminus' || act.do === 'mclear') memory(act.do);
    else press(act);
  }, []);

  const rows = calc ? sciRows : kind === 'graph' ? graphRows : kind === 'algebra' ? algebraRows : kind === 'hex' ? hexRows : numberRows;
  const plain = kind === 'number' || kind === 'hex';
  const control: KeyDef[] = plain ? [K.shift, K.left, K.right, K.hide] : [K.shift, page === 'abc' ? K.back : K.abc, page === 'more' ? K.back : K.more, K.left, K.right, calc ? K.flip : K.hide];
  const upper = plain || page === 'keys' ? rows : page === 'abc' ? letterRows.slice(0, 3) : null;
  const upperHeight = (calc ? 3 : 2) * small + (calc ? 2 : 1) * GAP;
  const line = (defs: KeyDef[], h: number, id: string, gy: number) => (
    <View key={id} style={styles.row}>
      {defs.map((d, i) => <Key key={`${id}${i}`} def={d} h={h} shifted={shifted} look={d.act.do === 'shift' && shifted ? 'on' : undefined} gx={(i + 0.5) / defs.length} gy={gy} width={width} onPress={onPress} />)}
    </View>
  );
  return (
    <View testID="keypad" style={[styles.pad, { paddingBottom: Math.max(inset.bottom, 10) }]}>
      {line(control, small, 'c', 0)}
      {upper
        ? upper.map((r, i) => line(r, page === 'abc' && !calc && !plain ? (upperHeight - 2 * GAP) / 3 + 5 : small, `${page}${i}`, i + 1))
        : (
          <ScrollView style={{ height: calc ? upperHeight : upperHeight + 40 }} contentContainerStyle={{ gap: GAP }} showsVerticalScrollIndicator>
            {catalog.map((g) => (
              <View key={g.title} style={{ gap: 4 }}>
                <Text style={{ color: t.bodyDim, fontFamily: t.font.regular, fontSize: 13 * t.font.scale }}>{g.title}</Text>
                {chunk(g.keys, 5).map((r, i) => <View key={i} style={styles.row}>{r.map((d, j) => <Key key={j} def={d} h={small} shifted={false} size={14} gx={(j + 0.5) / 5} gy={2} width={width} onPress={onPress} />)}{Array.from({ length: 5 - r.length }, (_, j) => <View key={`s${j}`} style={{ flex: 1 }} />)}</View>)}
              </View>
            ))}
          </ScrollView>
        )}
      {numbers(calc).map((r, i) => line(r, big, `n${i}`, i + 4))}
    </View>
  );
}
const chunk = <T,>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const styles = StyleSheet.create({ pad: { paddingHorizontal: 8, paddingTop: 8, gap: GAP }, row: { flexDirection: 'row', gap: GAP } });
