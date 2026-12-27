/** Where looks get made: from a number, from a word's codes, or by crossing two that exist. */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Button, Label, Panel } from '../components/ui';
import { MiniCalc } from '../look/MiniCalc';
import { HAND_RECIPES, describe, mixLooks, short } from '../look/genes';
import { Recipe, decode, encode, numberFrom, toCode, wordCodes } from '../look/recipe';
import { LOOKS, Theme, useTheme } from '../look/theme';
import { Made, anyRecipe, listOf, lookStore, madeTheme, recipeOf, themeOf, wearMade, whatCame } from '../state/look';
import { readCode } from '../look/genes';
import { useStore } from '../state/store';

/** Type a number or a word and see what it looks like. */
export function NumberLab() {
  const t = useTheme();
  const [text, setText] = useState('2048');
  const word = /\D/.test(text.replace(/[\s,]/g, '')), codes = useMemo(() => wordCodes(text), [text]);
  const n = word ? codes.number : numberFrom(text);
  const made: Made | null = useMemo(() => (n === null ? null : { code: toCode(decode(n)), name: word ? text.trim().slice(0, 18) : `No. ${short(n)}`, digits: n.toString() }), [n, word, text]);
  const to = (v: bigint) => setText(v.toString());
  return (
    <Panel>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
        {made && <MiniCalc t={madeTheme(made)} w={104} />}
        <View style={{ flex: 1, gap: 8 }}>
          <TextInput testID="look-number" value={text} onChangeText={setText} maxLength={400} placeholder="A number or a word" placeholderTextColor={t.dim} autoCapitalize="none" autoCorrect={false} accessibilityLabel="A number or a word"
            style={{ color: t.ink, borderBottomWidth: 3, borderColor: t.ink, fontFamily: t.font.medium, fontSize: 21 * t.font.scale, paddingVertical: 5, minWidth: 0 }} />
          {n === null ? <Label dim size={14}>Every number is a theme. So is every word.</Label> : <>
            {word && <Label dim size={13}>{codes.letters.slice(0, 9).map(([c, v]) => `${c === ' ' ? 'space' : c} ${v}`).join('  ')}{codes.letters.length > 9 ? '  …' : ''}</Label>}
            <Label size={14}>{describe(decode(n))}</Label>
          </>}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {made && <Button title="Wear it" label="Wear this number" onPress={() => wearMade(made)} />}
        {n !== null && <Button quiet title="Next number" onPress={() => to(n + BigInt(1))} />}
        <Button quiet title="Random" label="Random number" onPress={() => to(encode(anyRecipe()))} />
      </View>
    </Panel>
  );
}

type Parent = { key: string; name: string; recipe: Recipe; theme: Theme };
/** Tap two looks; every press of Mix gives them a different child. */
export function Mixer() {
  const t = useTheme(), s = useStore(lookStore, (x) => x);
  const pool: Parent[] = useMemo(() => {
    const own = (['endless', 'mine'] as const).filter((k) => (k === 'mine' ? s.me : s.flow)).map((k): Parent => ({ key: k, name: themeOf(k, s).name, recipe: recipeOf(k, s), theme: themeOf(k, s) }));
    return [...own, ...LOOKS.map((l): Parent => ({ key: l.id, name: l.name, recipe: HAND_RECIPES[l.id], theme: l })), ...s.shelf.flatMap((m): Parent[] => { const r = readCode(m.code); return r ? [{ key: m.code, name: m.name, recipe: r, theme: madeTheme(m) }] : []; })].filter((p, i, a) => a.findIndex((q) => q.key === p.key) === i);
  }, [s]);
  const [pair, setPair] = useState<[string, string]>(() => { const i = Math.floor(Math.random() * LOOKS.length), j = (i + 1 + Math.floor(Math.random() * (LOOKS.length - 1))) % LOOKS.length; return [LOOKS[i].id, LOOKS[j].id]; }), [slot, setSlot] = useState<0 | 1>(0), [turn, setTurn] = useState(() => Math.floor(Math.random() * 1e6));
  const [a, b] = pair.map((k) => pool.find((p) => p.key === k) ?? pool[0]) as [Parent, Parent];
  const { made, from } = useMemo(() => { const { child, from: f } = mixLooks(a.recipe, b.recipe, turn); return { made: { code: toCode(child), name: `${a.name} × ${b.name}`.slice(0, 34) } as Made, from: f }; }, [a, b, turn]);
  const seat = (p: Parent, i: 0 | 1) => (
    <Pressable testID={`mix-${i}`} accessibilityRole="button" accessibilityState={{ selected: slot === i }} accessibilityLabel={`${i ? 'Second' : 'First'} look: ${p.name}. Tap, then pick another below`} onPress={() => setSlot(i)} style={{ alignItems: 'center', gap: 4, flex: 1 }}>
      <View style={{ borderRadius: 15, borderWidth: 3, borderColor: slot === i ? t.ink : 'transparent', padding: 1 }}><MiniCalc t={p.theme} w={74} /></View>
      <Text numberOfLines={1} style={{ color: t.ink, fontFamily: t.font.medium, fontSize: 13 * t.font.scale }}>{p.name}</Text>
    </Pressable>
  );
  const sign = (c: string) => <Text allowFontScaling={false} style={{ color: t.ink, fontSize: 24, fontWeight: '700', marginTop: 34 }}>{c}</Text>;
  const gave = [[a.name, 'a'], [b.name, 'b'], ['both, blended', 'both']].map(([who, side]) => [who, whatCame(from, side as 'a')] as const).filter(([, x]) => x.length);
  return (
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
        {seat(a, 0)}{sign('×')}{seat(b, 1)}{sign('=')}
        <View style={{ alignItems: 'center', gap: 4, flex: 1.15 }}><View style={{ padding: 4 }}><MiniCalc t={madeTheme(made)} w={84} /></View></View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 14 }}>
        {pool.map((p) => <Pressable key={p.key} testID={`parent-${p.key}`} accessibilityRole="button" accessibilityLabel={`Mix in ${p.name}`} onPress={() => { setPair((x) => (slot ? [x[0], p.key] : [p.key, x[1]])); setSlot(slot ? 0 : 1); }} style={{ borderRadius: 12, borderWidth: 2.5, padding: 1, borderColor: pair.includes(p.key) ? t.ink : 'transparent' }}><MiniCalc t={p.theme} w={52} /></Pressable>)}
      </ScrollView>
      <Label dim size={13}>{gave.map(([who, x]) => `${listOf([...x]).replace(/^./, (c) => c.toUpperCase())} from ${who}.`).join(' ')} The rest is chance.</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Button title="Wear it" label="Wear this mix" onPress={() => wearMade(made)} /><Button quiet title="Mix again" onPress={() => setTurn((x) => x + 1)} /></View>
    </Panel>
  );
}
