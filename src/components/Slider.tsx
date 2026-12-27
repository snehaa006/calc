import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/theme';

type Props = { value: number; min: number; max: number; color: string; label: string; onChange: (v: number) => void };

export function Slider({ value, min, max, color, label, onChange }: Props) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const origin = useRef(0);
  const at = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  const step = 10 ** Math.floor(Math.log10((max - min) / 100 || 0.01));
  const move = (x: number) => { if (!w) return; const v = min + Math.max(0, Math.min(1, x / w)) * (max - min); onChange(Number((Math.round(v / step) * step).toFixed(8))); };
  return (
    <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.max(min, Math.min(max, value + (e.nativeEvent.actionName === 'increment' ? 1 : -1) * step * 5)))}
      onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flex: 1, height: 40, justifyContent: 'center' }}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => { origin.current = e.nativeEvent.pageX - e.nativeEvent.locationX; move(e.nativeEvent.locationX); }} onResponderMove={(e) => move(e.nativeEvent.pageX - origin.current)}>
      <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: t.line }}><View style={{ width: `${at * 100}%`, height: 4, borderRadius: 2, backgroundColor: color }} /></View>
      <View pointerEvents="none" style={{ position: 'absolute', left: at * w - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: t.panel, borderWidth: 3, borderColor: color }} />
    </View>
  );
}
