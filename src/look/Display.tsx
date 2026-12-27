/** The display's housing: plain glass, comic panel, bolted plate, wooden frame… */
import React, { ReactNode, useEffect, useState } from 'react';
import { Animated, StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { DisplayTrim } from './Backdrop';
import { InkContext, useTheme } from './theme';
import { mix } from './color';
import { useChannels, MOVES } from '../fx/moves';
import { bus } from '../fx/bus';

export function Display({ children, style, onSize }: { children: ReactNode; style?: StyleProp<ViewStyle>; onSize?: (w: number, h: number) => void }) {
  const t = useTheme();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const ch = useChannels();
  useEffect(() => bus.on('oops', () => { ch.reset(); MOVES.shake(ch, Math.random).start(); }), [ch]);
  const F: Record<typeof t.frame, ViewStyle> = {
    plain: { borderRadius: 16 },
    comic: { borderRadius: 5, borderWidth: 3, borderColor: t.outline },
    bolted: { borderRadius: 12, borderWidth: 7, borderColor: mix(t.keys.num.face, '#5D6A74', 0.55) },
    sketch: { borderWidth: 3, borderColor: t.outline, borderTopLeftRadius: 16, borderTopRightRadius: 9, borderBottomLeftRadius: 10, borderBottomRightRadius: 18 },
    board: { borderRadius: 4, borderWidth: 8, borderColor: t.outline },
    pixel: { borderWidth: 4, borderColor: t.outline },
    double: { borderRadius: 14, borderWidth: 3, borderColor: t.outline },
    dashed: { borderRadius: 18, borderWidth: 3, borderStyle: 'dashed', borderColor: mix(t.lcd, t.lcdInk, 0.7) },
  };
  const ears = t.pack === 'kitty';
  return (
    <Animated.View style={[{ marginHorizontal: 8, marginTop: ears ? 21 : 0 }, ch.style, style]}>
      {ears && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: -25, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20 }}>{[0, 1].map((i) => <Svg key={i} width={70} height={44} viewBox="0 0 54 34"><Path d="M2 34Q8 4 18 3q12 6 34 31z" transform={i ? 'translate(54 0) scale(-1 1)' : undefined} fill={t.lcd} /><Path d="M12 30q3-16 8-18 6 5 16 18z" transform={i ? 'translate(54 0) scale(-1 1)' : undefined} fill={mix(t.lcd, t.accent, 0.35)} /></Svg>)}</View>}
      {t.frame === 'comic' && <View style={{ position: 'absolute', left: 5, top: 5, right: -4, bottom: -4, borderRadius: 5, backgroundColor: t.outline }} />}
      <View style={[{ flex: 1, backgroundColor: t.lcd, overflow: 'hidden' }, F[t.frame]]} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; const w = Math.round(width), h = Math.round(height); setSize({ w, h }); onSize?.(w, h); }}>
        <DisplayTrim t={t} w={size.w} h={size.h} />
        {t.frame === 'double' && <View pointerEvents="none" style={{ position: 'absolute', left: 4, top: 4, right: 4, bottom: 4, borderRadius: 8, borderWidth: 1.5, borderColor: mix(t.lcd, t.lcdInk, 0.45) }} />}
        <InkContext.Provider value={{ ink: t.lcdInk, dim: t.lcdDim }}>{children}</InkContext.Provider>
      </View>
      {t.frame === 'bolted' && [{ left: 0, top: 0 }, { right: 0, top: 0 }, { left: 0, bottom: 0 }, { right: 0, bottom: 0 }].map((p, i) => <View key={i} pointerEvents="none" style={[p, { position: 'absolute', width: 15, height: 15, borderRadius: 8, backgroundColor: mix(t.keys.num.face, '#000000', 0.12), borderWidth: 1.5, borderColor: t.outline, alignItems: 'center', justifyContent: 'center' }]}><View style={{ width: 9, height: 1.8, backgroundColor: t.outline, transform: [{ rotate: `${20 + i * 50}deg` }] }} /></View>)}
    </Animated.View>
  );
}
