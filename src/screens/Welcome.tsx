/** First meeting: whose calculator is this? Also greets anyone who was passed a link. */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Label } from '../components/ui';
import { MiniCalc } from '../look/MiniCalc';
import { Buddy } from '../look/Buddy';
import { Backdrop } from '../look/Backdrop';
import { InkContext, ThemeContext, Theme, useTheme } from '../look/theme';
import { VIBES, Vibe } from '../look/genes';
import { catchUp, growMe, lookStore, personTheme, Person } from '../state/look';
import { useStore } from '../state/store';
import { useFace } from '../look/useFace';

export function Welcome({ onDone }: { onDone: () => void }) {
  const invite = useStore(lookStore, (s) => s.invite);
  const mine = useTheme();
  // Someone else's calculator arrives still wearing their look.
  const theirs = useMemo(() => (invite ? personTheme(invite[invite.length - 1]) : null), [invite]);
  const ready = useFace(theirs ?? mine);
  const t = theirs && ready ? theirs : mine;
  return <ThemeContext.Provider value={t}><InkContext.Provider value={{ ink: t.bodyInk, dim: t.bodyDim }}><Card t={t} invite={invite} onDone={onDone} /></InkContext.Provider></ThemeContext.Provider>;
}

function Card({ t, invite, onDone }: { t: Theme; invite: Person[] | null; onDone: () => void }) {
  const { width, height } = useWindowDimensions(), inset = useSafeAreaInsets();
  const from = invite?.[invite.length - 1];
  const before = useStore(lookStore, (s) => s.inviteBefore);
  const place = (invite?.length ?? 0) + before + 1;
  const finish = (name: string, vibe: Vibe | null) => {
    const chain = invite ?? lookStore.get().chain;
    const me = growMe(name, vibe, 0, chain);
    // It starts as theirs alone, then keeps evolving from there.
    lookStore.set({ me, chain, before: invite ? before : lookStore.get().before, look: 'endless', flow: { code: me.genes, name: me.name, gen: 0 }, met: true, invite: null });
    onDone();
  };
  const skip = () => { lookStore.set({ met: true, invite: null }); catchUp(); onDone(); };
  return (
    <View testID="welcome" style={[StyleSheet.absoluteFill, { backgroundColor: t.body, zIndex: 30 }]}>
      <Backdrop t={t} w={width} h={height} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingTop: inset.top + 20, paddingBottom: inset.bottom + 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center', gap: 14 }}>
          <View style={{ alignItems: 'center' }}><Buddy kind={t.buddy} t={t} size={height < 640 ? 84 : 130} /></View>
          <Text accessibilityRole="header" style={{ color: t.bodyInk, fontFamily: t.font.bold, fontSize: 32 * t.font.scale, lineHeight: 37 * Math.max(1, t.font.scale), textAlign: 'center' }}>{from ? `${from.name} passed you this calculator` : 'Whose calculator is this?'}</Text>
          <Label style={{ textAlign: 'center' }}>{from ? `You’re number ${place} in the chain. Tell it your name and it turns into yours, keeping two things from ${from.name}.` : 'Tell it your name and it grows a look nobody else has. Then every answer changes it again.'}</Label>
          {invite && invite.length > 1 && <ChainRow people={invite} />}
          <MakeMine onMake={finish} title={from ? 'Make it mine' : 'Grow my look'} />
          <Pressable accessibilityRole="button" hitSlop={10} onPress={skip} style={{ alignSelf: 'center', padding: 8 }}><Text style={{ color: t.bodyInk, fontFamily: t.font.medium, fontSize: 15 * t.font.scale, textDecorationLine: 'underline' }}>Just let me calculate</Text></Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

export function MakeMine({ onMake, title, start = '', vibe: v0 = null }: { onMake: (name: string, vibe: Vibe | null) => void; title: string; start?: string; vibe?: Vibe | null }) {
  const t = useTheme();
  const [name, setName] = useState(start), [vibe, setVibe] = useState<Vibe | null>(v0), [ask, setAsk] = useState(false);
  useEffect(() => { setAsk(false); }, [name]);
  const make = () => (name.trim() ? onMake(name, vibe) : setAsk(true));
  return (
    <View style={{ backgroundColor: t.panel, borderRadius: 16, padding: 16, gap: 12, borderWidth: 2, borderColor: t.outline }}>
      <InkContext.Provider value={{ ink: t.ink, dim: t.dim }}>
        <TextInput testID="name" value={name} onChangeText={setName} maxLength={18} placeholder="Your name" placeholderTextColor={t.dim} autoCapitalize="words" autoCorrect={false} returnKeyType="done" onSubmitEditing={make} accessibilityLabel="Your name"
          style={{ color: t.ink, borderBottomWidth: 3, borderColor: ask ? '#C62F2F' : t.ink, fontFamily: t.font.medium, fontSize: 24 * t.font.scale, paddingVertical: 6 }} />
        {ask && <Label>Type a name first, even a nickname</Label>}
        <Label dim size={14}>Pick what sounds most like you</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {VIBES.map((v) => { const on = vibe === v.id, ink = on ? t.keys.on.ink : t.keys.fn.ink; return <Pressable key={v.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setVibe(on ? null : v.id)} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 20, backgroundColor: on ? t.keys.on.face : t.keys.fn.face }}><Text style={{ color: ink, fontFamily: t.font.medium, fontSize: 14 * t.font.scale }}>{v.name}</Text></Pressable>; })}
        </View>
        <Button title={title} onPress={make} />
      </InkContext.Provider>
    </View>
  );
}

export function ChainRow({ people, me }: { people: Person[]; me?: Person }) {
  const t = useTheme(), all = me ? [...people, me] : people;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', flexGrow: 1, justifyContent: 'center' }}>
      {all.map((p, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center' }}>
          {i > 0 && <View style={{ width: 16, height: 4, marginBottom: 20, backgroundColor: t.bodyInk }} />}
          <View style={{ alignItems: 'center', gap: 4, width: 72 }}><MiniCalc t={personTheme(p)} w={58} /><Text numberOfLines={1} style={{ color: t.bodyInk, fontFamily: t.font.medium, fontSize: 13 * t.font.scale }}>{me && i === all.length - 1 ? 'You' : p.name}</Text></View>
        </View>
      ))}
    </ScrollView>
  );
}
