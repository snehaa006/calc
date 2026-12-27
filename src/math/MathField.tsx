import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleProp, Text, View, ViewStyle } from 'react-native';
import { MathView } from './MathView';
import { Kind, fieldNodes, focusField, getDoc, setDoc, useDoc, useFocused } from '../state/fields';
import { docOf } from './editor';
import { useInk, useTheme } from '../look/theme';

type Props = { id: string; kind: Kind; size?: number; color?: string; hint?: string; label: string; align?: 'left' | 'right' | 'center'; style?: StyleProp<ViewStyle> };

/** An editable expression. The keypad types into whichever field was tapped last. */
export function MathField({ id, kind, size = 22, color, hint, label, align = 'left', style }: Props) {
  const t = useTheme(), { dim } = useInk();
  const doc = useDoc(id);
  const focused = useFocused(id);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const atEnd = !doc.path.length && doc.pos === doc.row.length;
  useEffect(() => { if (focused && atEnd) scroll.current?.scrollToEnd({ animated: false }); }, [doc, focused, atEnd]);
  // In the browser a tap on a digit also reaches the field behind it; the digit wins.
  const tapped = useRef(0);
  const toEnd = () => { if (Date.now() - tapped.current < 400) return; focusField(id, kind); setDoc(id, docOf(getDoc(id).row)); };
  return (
    <Pressable ref={(n) => { fieldNodes[id] = n; }} testID={`field-${id}`} accessibilityLabel={label} accessibilityHint="Opens the calculator keypad" onPress={toEnd} style={[{ justifyContent: 'center', minHeight: size * 1.7, paddingVertical: 3 }, style]}>
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" onContentSizeChange={() => { if (focused && atEnd) scroll.current?.scrollToEnd({ animated: false }); }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center', alignItems: 'center' }}>
        {!doc.row.length && hint && <Text style={{ position: 'absolute', left: align === 'left' ? 4 : undefined, color: dim, fontFamily: t.font.regular, fontSize: Math.min(17, size * 0.78) * t.font.scale }}>{hint}</Text>}
        <Pressable onPress={toEnd} style={{ paddingHorizontal: 2, minWidth: 4 }}>
          <View><MathView row={doc.row} size={size} color={color} caret={focused ? doc : null} onTap={(path, pos) => { tapped.current = Date.now(); focusField(id, kind); setDoc(id, { row: getDoc(id).row, path, pos }); }} /></View>
        </Pressable>
      </ScrollView>
    </Pressable>
  );
}
