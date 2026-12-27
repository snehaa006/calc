/** First meeting. Type your name and watch it turn into a number, and the number into a look. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Label } from '../components/ui';
import { MiniCalc } from '../look/MiniCalc';
import { Buddy } from '../look/Buddy';
import { Backdrop } from '../look/Backdrop';
import { InkContext, ThemeContext, Theme, useTheme } from '../look/theme';
import { nameNumber, short } from '../look/genes';
import { wordCodes } from '../look/recipe';
import { Me, chaosNow, growMe, lookStore, madeTheme, personTheme, Person } from '../state/look';
import { perform } from '../state/stage';
import { HOW_MANY, LOWEST } from '../fx/performance';
import { chars } from '../math/cells';
import { useStore } from '../state/store';
import { loadAllFaces, loadFace } from '../look/useFace';
import { Enter } from '../fx/Enter';

/** The look a name makes, already dressed, a moment after each letter. */
function useNamed(name: string, chain: Person[], fallback: Theme): { me: Me | null; theme: Theme } {
  const me = useMemo(() => (name.trim() ? growMe(name, 0, chain) : null), [name, chain]);
  const want = me ? madeTheme({ code: me.genes, name: me.name }) : fallback, [theme, setTheme] = useState(want), latest = useRef(want);
  useEffect(() => { latest.current = want; loadFace(want).then(() => { if (latest.current === want) setTheme(want); }); }, [want]);
  return { me, theme };
}

export function Welcome({ onDone }: { onDone: () => void }) {
  const invite = useStore(lookStore, (s) => s.invite), mine = useTheme();
  const [name, setName] = useState(''), chain = useMemo(() => invite ?? [], [invite]);
  useEffect(() => { loadAllFaces(); }, []);
  // Someone else's calculator arrives still wearing their look, until you start typing.
  const theirs = useMemo(() => (invite ? personTheme(invite[invite.length - 1]) : null), [invite]);
  const { me, theme } = useNamed(name, chain, theirs ?? mine);
  return <ThemeContext.Provider value={theme}><InkContext.Provider value={{ ink: theme.bodyInk, dim: theme.bodyDim }}><Card t={theme} me={me} name={name} setName={setName} invite={invite} onDone={onDone} /></InkContext.Provider></ThemeContext.Provider>;
}

/** A new owner takes over: their name performs its own number, and the calculator comes out wearing it. */
export function takeOver(me: Me, patch: Partial<ReturnType<typeof lookStore.get>> = {}) {
  const n = nameNumber(me.name), full = n.toString(), theme = madeTheme({ code: me.genes, name: me.name });
  if (chaosNow() !== 'calm') perform({ number: LOWEST + Number(n % BigInt(HOW_MANY)), label: full.length > 24 ? short(n) : full, sum: chars(me.name), lines: [chars(me.name)], value: null, caption: 'This one’s yours', theme });
  lookStore.set({ me, look: 'mine', ...patch });
}

function Card({ t, me, name, setName, invite, onDone }: { t: Theme; me: Me | null; name: string; setName: (s: string) => void; invite: Person[] | null; onDone: () => void }) {
  const { width, height } = useWindowDimensions(), inset = useSafeAreaInsets();
  const from = invite?.[invite.length - 1], before = useStore(lookStore, (s) => s.inviteBefore), place = (invite?.length ?? 0) + before + 1;
  const finish = () => { if (!me) return; const s = lookStore.get(); takeOver(me, { chain: invite ?? s.chain, before: invite ? before : s.before, met: true, invite: null }); onDone(); };
  const skip = () => { lookStore.set({ met: true, invite: null }); onDone(); };
  return (
    <View testID="welcome" style={[StyleSheet.absoluteFill, { backgroundColor: t.body, zIndex: 30 }]}>
      <Backdrop t={t} w={width} h={height} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingTop: inset.top + 20, paddingBottom: inset.bottom + 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center', gap: 14 }}>
          <View style={{ alignItems: 'center' }}><Enter seed={name.length * 31 + (name.codePointAt(name.length - 1) ?? 0)}><Buddy key={t.id} kind={t.buddy} t={t} size={height < 640 ? 84 : 130} /></Enter></View>
          <Text accessibilityRole="header" style={{ color: t.bodyInk, fontFamily: t.font.bold, fontSize: 32 * t.font.scale, lineHeight: 37 * Math.max(1, t.font.scale), textAlign: 'center' }}>{from ? `${from.name} passed you this calculator` : 'Whose calculator is this?'}</Text>
          <Label style={{ textAlign: 'center' }}>{from ? `You’re number ${place} in the chain. Type your name to make it yours. It keeps two things from ${from.name}.` : 'Type your name. It turns into a number, and the number becomes your theme.'}</Label>
          {invite && invite.length > 1 && <ChainRow people={invite} />}
          <NameBox name={name} setName={setName} onMake={finish} title="Make it mine" ready={!!me} />
          <Pressable accessibilityRole="button" hitSlop={10} onPress={skip} style={{ alignSelf: 'center', padding: 8 }}><Text style={{ color: t.bodyInk, fontFamily: t.font.medium, fontSize: 15 * t.font.scale, textDecorationLine: 'underline' }}>Just let me calculate</Text></Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function NameBox({ name, setName, onMake, title, ready }: { name: string; setName: (s: string) => void; onMake: () => void; title: string; ready: boolean }) {
  const t = useTheme(), [ask, setAsk] = useState(false);
  useEffect(() => { setAsk(false); }, [name]);
  const make = () => (ready ? onMake() : setAsk(true)), letters = wordCodes(name.toLowerCase()).letters;
  return (
    <View style={{ backgroundColor: t.panel, borderRadius: 16, padding: 16, gap: 12, borderWidth: 2, borderColor: t.outline }}>
      <InkContext.Provider value={{ ink: t.ink, dim: t.dim }}>
        <TextInput testID="name" value={name} onChangeText={setName} maxLength={18} placeholder="Your name" placeholderTextColor={t.dim} autoCapitalize="words" autoCorrect={false} returnKeyType="done" onSubmitEditing={make} accessibilityLabel="Your name"
          style={{ color: t.ink, borderBottomWidth: 3, borderColor: ask ? '#C62F2F' : t.ink, fontFamily: t.font.medium, fontSize: 28 * t.font.scale, paddingVertical: 6, textAlign: 'center' }} />
        {ask && <Label>Type a name first, even a nickname</Label>}
        <View style={{ minHeight: 66, justifyContent: 'center' }}>
          {letters.length ? <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>{letters.map(([c, v], i) => <View key={i} style={{ alignItems: 'center', minWidth: 30 }}><Text allowFontScaling={false} style={{ color: t.dim, fontFamily: t.font.regular, fontSize: 13 * t.font.scale }}>{c === ' ' ? '␣' : c}</Text><Text allowFontScaling={false} style={{ color: t.ink, fontFamily: t.font.bold, fontSize: (letters.length > 9 ? 13 : 17) * t.font.scale }}>{v}</Text></View>)}</View>
          </> : <Label dim size={14} style={{ textAlign: 'center' }}>Every letter changes everything</Label>}
        </View>
        <Button title={title} onPress={make} />
      </InkContext.Provider>
    </View>
  );
}

/** The same box, for changing the name later on. */
export function Rename({ onDone }: { onDone: () => void }) {
  const s = useStore(lookStore, (x) => x), [name, setName] = useState(s.me?.name ?? '');
  const me = useMemo(() => (name.trim() ? growMe(name, 0, s.chain) : null), [name, s.chain]);
  return (
    <View style={{ gap: 12 }}>
      {me && <View style={{ alignItems: 'center' }}><MiniCalc t={madeTheme({ code: me.genes, name: me.name })} w={130} /></View>}
      <NameBox name={name} setName={setName} title="Make it mine" ready={!!me} onMake={() => { if (me) { takeOver(me); onDone(); } }} />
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
