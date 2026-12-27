import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Choices, Label } from '../components/ui';
import { Backdrop } from '../look/Backdrop';
import { MiniCalc } from '../look/MiniCalc';
import { Icon } from '../look/sprites';
import { LOOKS, Theme, useTheme } from '../look/theme';
import { TRAIT_NAMES } from '../look/genes';
import { loadAllFaces } from '../look/useFace';
import { ChainRow, MakeMine } from './Welcome';
import { Chaos, growMe, lookStore, randomLook, shareLink, themeOf } from '../state/look';
import { useStore } from '../state/store';
import { dock, inExtension, inPopup, openTab } from '../state/browser';

const CHAOS: { id: Chaos; name: string; about: string }[] = [
  { id: 'calm', name: 'Calm', about: 'Keys just press. Answers appear straight away.' },
  { id: 'wild', name: 'Wild', about: 'Every press does something you didn’t expect.' },
  { id: 'unhinged', name: 'Unhinged', about: 'Everything, all the time. Good for filming.' },
];

export function LookSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const s = useStore(lookStore, (x) => x);
  const { width, height } = useWindowDimensions(), inset = useSafeAreaInsets();
  const [editing, setEditing] = useState(false), [link, setLink] = useState(''), [copied, setCopied] = useState(false);
  const [, fonts] = useState(false);
  useEffect(() => { let on = true; loadAllFaces().then(() => { if (on) fonts(true); }); return () => { on = false; }; }, []);
  const room = Math.min(520, width) - 32, w = Math.floor((room - 24) / 3);
  const { me } = s, person = me && { name: me.name, genes: me.genes };
  const parent = s.chain[s.chain.length - 1];
  const pick = (look: string) => lookStore.set({ look });
  const card = (key: string, look: Theme, name: string, on: boolean, go: () => void, badge?: React.ReactNode) => (
    <Pressable key={key} testID={`look-${key}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={name} onPress={go} style={{ width: w, alignItems: 'center', gap: 5 }}>
      <View style={{ borderRadius: 17, borderWidth: 3, borderColor: on ? t.bodyInk : 'transparent', padding: 2 }}><MiniCalc t={look} w={w - 10} />{badge}</View>
      <Text numberOfLines={1} style={{ color: t.bodyInk, fontFamily: on ? t.font.bold : t.font.regular, fontSize: 14 * t.font.scale }}>{name}</Text>
    </Pressable>
  );
  const heading = (text: string) => <Text accessibilityRole="header" style={{ color: t.bodyInk, fontFamily: t.font.bold, fontSize: 21 * t.font.scale, marginTop: 8 }}>{text}</Text>;

  const pass = async () => {
    if (!me) return;
    const url = shareLink(me, s.chain, s.before), message = `${me.name} passed you a calculator. Open it and it turns into yours.`;
    setLink(url); setCopied(false);
    try {
      if (Platform.OS !== 'web') await Share.share(Platform.OS === 'ios' ? { message, url } : { message: `${message} ${url}` });
      else if (navigator.share && !inExtension) await navigator.share({ title: 'Calculator', text: message, url });
      else await copy(url);
    } catch { /* they changed their mind, or this browser can't share; the link is on screen */ }
  };
  const copy = async (url: string) => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); } };

  return (
    <View testID="look-sheet" style={[StyleSheet.absoluteFill, { backgroundColor: t.body, zIndex: 15 }]}>
      <Backdrop t={t} w={width} h={height} />
      <ScrollView contentContainerStyle={{ width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 16, paddingTop: inset.top + 8, paddingBottom: inset.bottom + 32, gap: 12 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text accessibilityRole="header" style={{ color: t.bodyInk, fontFamily: t.font.bold, fontSize: 28 * t.font.scale }}>Looks</Text>
          <Pressable testID="close-looks" accessibilityRole="button" accessibilityLabel="Back to the calculator" hitSlop={10} onPress={onClose} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={26} color={t.bodyInk} /></Pressable>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {me && card('mine', themeOf('mine', '', me), me.name, s.look === 'mine', () => pick('mine'))}
          {LOOKS.map((l) => card(l.id, l, l.name, s.look === l.id, () => pick(l.id)))}
          {card('surprise', themeOf('surprise', s.surprise, null), 'Surprise me', s.look === 'surprise', () => lookStore.set({ look: 'surprise', surprise: randomLook() }), <View style={{ position: 'absolute', right: -4, top: -4, width: 34, height: 34, borderRadius: 17, backgroundColor: t.keys.go.face, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.outline }}><Icon name="dice" size={20} color={t.keys.go.ink} /></View>)}
        </View>

        {heading(me ? `${me.name}’s own look` : 'Get your own look')}
        {me && !editing ? (
          <>
            {parent && me.kept.length > 0 && <Label>{`Your ${me.kept.map((k) => TRAIT_NAMES[k]).join(' and ')} came from ${parent.name}.`}</Label>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button quiet title="Grow another version" onPress={() => lookStore.set({ me: growMe(me.name, me.vibe, me.turn + 1, s.chain), look: 'mine' })} />
              <Button quiet title="Change name" onPress={() => setEditing(true)} />
            </View>
          </>
        ) : <MakeMine key={String(editing)} title="Grow my look" start={me?.name} vibe={me?.vibe} onMake={(name, vibe) => { lookStore.set({ me: growMe(name, vibe, 0, s.chain), look: 'mine' }); setEditing(false); }} />}

        {heading('Pass it on')}
        <Label>{me ? 'Whoever opens your link types their name and gets their own look. It keeps two things from yours, and theirs carries on to the next person.' : 'Grow your own look first. Then your link starts the chain.'}</Label>
        {me && <Button title="Pass it on" onPress={pass} />}
        {link ? <Pressable onPress={() => copy(link)} accessibilityRole="button" accessibilityLabel="Copy the link" style={{ backgroundColor: t.panel, borderRadius: 10, padding: 12, gap: 4 }}><Text selectable numberOfLines={2} style={{ color: t.ink, fontFamily: 'Rubik_400Regular', fontSize: 13 }}>{link}</Text>{Platform.OS === 'web' && <Text style={{ color: t.dim, fontFamily: t.font.medium, fontSize: 13 * t.font.scale }}>{copied ? 'Copied' : 'Tap to copy'}</Text>}</Pressable> : null}
        {s.chain.length > 0 && person && <ChainRow people={s.chain} me={person} />}

        {inPopup && (
          <>
            {heading('Keep it open')}
            <Label>This window closes when you click away. Dock it at the side to calculate while you browse.</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Button quiet title="Dock at the side" onPress={dock} /><Button quiet title="Open in a tab" onPress={openTab} /></View>
          </>
        )}

        {heading('How wild?')}
        <View style={{ marginHorizontal: -16 }}><Choices<Chaos> label="How wild" value={s.chaos} options={CHAOS} onChange={(chaos) => lookStore.set({ chaos, pickedChaos: true })} /></View>
        <Label>{CHAOS.find((c) => c.id === s.chaos)!.about}</Label>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Label style={{ flex: 1 }}>New look every time I open it</Label>
          <Switch accessibilityLabel="New look every time I open it" value={s.everyOpen} onValueChange={(everyOpen) => lookStore.set({ everyOpen })} trackColor={{ true: t.keys.go.face, false: t.bodyDim }} thumbColor="#FFFFFF" />
        </View>
      </ScrollView>
    </View>
  );
}
