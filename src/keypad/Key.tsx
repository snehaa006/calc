import React, { memo, useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { MathView } from '../math/MathView';
import { useTheme } from '../theme/theme';
import type { Face, KeyDef, Look } from './keys';

export const tick = () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };

type Props = { def: KeyDef; h: number; shifted: boolean; look?: Look; size?: number; onPress: (def: KeyDef, useAlt: boolean) => void };

/** One keycap. Every key in the app goes through here, so theme effects have a single home. */
export const Key = memo(function Key({ def, h, shifted, look, size, onPress }: Props) {
  const t = useTheme();
  const repeat = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const useAlt = shifted && !!def.alt;
  const shown = useAlt ? def.alt! : def;
  const c = t.keys[look ?? def.look ?? 'fn'];
  const small = def.look === undefined;
  const S = size ?? (small ? Math.min(17, h * 0.42) : h * 0.46);
  const stop = () => { clearInterval(repeat.current); repeat.current = undefined; };
  const fire = () => { tick(); onPress(def, useAlt); };
  const label = (face: Face, s: number, color: string) => (typeof face === 'string'
    ? <Text allowFontScaling={false} selectable={false} numberOfLines={1} style={{ color, fontSize: face.length > 3 && !small ? s * 0.62 : face.length === 3 && !small ? s * 0.72 : s, fontFamily: small ? t.font.medium : t.font.medium }}>{face}</Text>
    : <MathView row={face} size={s} color={color} />);
  return (
    <Pressable
      testID={`key-${def.say}`} accessibilityRole="button" accessibilityLabel={shown.say} style={styles.hit}
      onPress={fire}
      delayLongPress={350}
      onLongPress={def.act.do === 'del' ? () => { fire(); repeat.current = setInterval(fire, 70); } : def.alt ? () => { tick(); onPress(def, true); } : undefined}
      onPressOut={stop}
    >
      {({ pressed }) => (
        <View style={{ height: h, borderRadius: Math.min(12, h * 0.24), backgroundColor: c.edge }}>
          <View style={[styles.cap, { height: h - 3, borderRadius: Math.min(12, h * 0.24), backgroundColor: c.face, transform: [{ translateY: pressed ? 2.5 : 0 }] }]}>
            {label(shown.face, S, useAlt ? c.alt : c.ink)}
          </View>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({ hit: { flex: 1 }, cap: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } });
