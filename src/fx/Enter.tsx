import React, { ReactNode, useEffect } from 'react';
import { Animated } from 'react-native';
import { anyMove, play, useChannels } from './moves';
import { stream } from '../look/genes';

/** Enters with a different move each time it is used. */
export function Enter({ children, seed }: { children: ReactNode; seed: number }) {
  const ch = useChannels();
  useEffect(() => { ch.reset(); play(ch, anyMove(stream(seed))).start(); }, [ch, seed]);
  return <Animated.View style={ch.style}>{children}</Animated.View>;
}
