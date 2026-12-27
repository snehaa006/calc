/** Turns "where is it at time t" into an animated view. Everything on stage runs off one clock. */
import React, { ReactNode, useState } from 'react';
import { Animated, StyleProp, View, ViewStyle } from 'react-native';
import type { Pose } from './forge';

const SAMPLES = 96;
const REST = { x: 0, y: 0, r: 0, rx: 0, ry: 0, s: 1, sx: 1, sy: 1, o: 1 };
export function film(clock: Animated.Value, at: (t: number) => Pose): object {
  const T = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES), poses = T.map(at);
  const on = (k: keyof Pose, unit?: 'deg') => {
    const v = poses.map((p) => p[k] ?? REST[k]);
    if (v.every((x) => Math.abs(x - v[0]) < 1e-4)) return v[0] === REST[k] ? null : unit ? `${v[0]}deg` : v[0];
    return clock.interpolate({ inputRange: T, outputRange: (unit ? v.map((x) => `${x.toFixed(2)}deg`) : v) as number[] });
  };
  const transform: object[] = [], add = (name: string, v: unknown) => { if (v !== null) transform.push({ [name]: v }); }, rx = on('rx', 'deg'), ry = on('ry', 'deg');
  if (rx !== null || ry !== null) transform.push({ perspective: 700 });
  add('translateX', on('x')); add('translateY', on('y')); add('rotateX', rx); add('rotateY', ry); add('rotate', on('r', 'deg')); add('scale', on('s')); add('scaleX', on('sx')); add('scaleY', on('sy'));
  const opacity = on('o');
  return opacity === null ? { transform } : { transform, opacity };
}

/** A box of size `box`, centred on (x, y), moving the way `at` says. */
export function Fly({ clock, at, box, x = 0, y = 0, style, children }: { clock: Animated.Value; at: (t: number) => Pose; box: [number, number]; x?: number; y?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const [moving] = useState(() => film(clock, at));
  return <Animated.View style={[{ position: 'absolute', left: x - box[0] / 2, top: y - box[1] / 2, width: box[0], height: box[1], alignItems: 'center', justifyContent: 'center' }, style, moving]}>{children}</Animated.View>;
}
export const Fixed = ({ box, x, y, style, children }: { box: [number, number]; x: number; y: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) => <View style={[{ position: 'absolute', left: x - box[0] / 2, top: y - box[1] / 2, width: box[0], height: box[1] }, style]}>{children}</View>;
