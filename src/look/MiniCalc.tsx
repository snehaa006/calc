/** A thumbnail of the calculator wearing a given look. */
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Cap } from '../keypad/Key';
import { Buddy } from './Buddy';
import { Backdrop } from './Backdrop';
import { Theme } from './theme';
import { Text } from 'react-native';

export const MiniCalc = memo(function MiniCalc({ t, w }: { t: Theme; w: number }) {
  const k = w / 100, looks = ['num', 'num', 'wipe', 'num', 'num', 'op', 'fn', 'num', 'go'] as const;
  return (
    <View pointerEvents="none" style={{ width: w, height: w * 1.28, borderRadius: 13 * k, backgroundColor: t.body, borderWidth: StyleSheet.hairlineWidth, borderColor: t.outline, padding: 7 * k, gap: 5 * k, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: 250, height: 320, transform: [{ translateX: (w - 250) / 2 }, { translateY: (w * 1.28 - 320) / 2 }, { scale: w / 250 }] }}><Backdrop t={t} w={250} h={320} /></View>
      <View style={{ height: 40 * k, borderRadius: t.frame === 'pixel' ? 0 : 6 * k, backgroundColor: t.lcd, borderWidth: t.frame === 'plain' ? 0 : 2 * k, borderColor: t.outline, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 5 * k }}>
        <Buddy kind={t.buddy} t={t} size={33 * k} still /><Text allowFontScaling={false} style={{ color: t.lcdInk, fontFamily: t.font.bold, fontSize: 20 * k * t.font.scale }}>42</Text>
      </View>
      {[0, 1, 2].map((r) => <View key={r} style={{ flexDirection: 'row', gap: 4 * k }}>{[0, 1, 2].map((c) => { const look = looks[r * 3 + c]; return <View key={c} style={{ flex: 1 }}><Cap t={t} c={t.keys[look]} h={18 * k} pressed={false} id={`${r}${c}`} big={false}><View /></Cap></View>; })}</View>)}
    </View>
  );
});
