import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Choices, Label } from '../components/ui';
import { Backdrop } from '../look/Backdrop';
import { MiniCalc } from '../look/MiniCalc';
import { Icon } from '../look/sprites';
import { LOOKS, Theme, useTheme } from '../look/theme';
import { loadAllFaces } from '../look/useFace';
import { ChainRow, Rename } from './Welcome';
import { Mixer, NumberLab } from './Lab';
import { Change, Chaos, changeOf, growMe, lookStore, setChange, madeTheme, shareLink, surprise, themeOf, wearMade } from '../state/look';
import { useStore } from '../state/store';
import { dock, inExtension, inPopup, openTab } from '../state/browser';

const CHAOS: { id: Chaos; name: string; about: string }[] = [
  { id: 'calm', name: 'Calm', about: 'Keys just press. Answers appear straight away.' },
  { id: 'wild', name: 'Wild', about: 'A random number runs a new show for every sum, and numbers never run out. Every key does something you didn’t expect, too.' },
  { id: 'unhinged', name: 'Unhinged', about: 'The same, with every key going off at once. Good for filming.' },
];

const CHANGES: { id: Change; name: string; about: string }[] = [
  { id: 'never', name: 'Never', about: 'It stays until you pick another.' },
  { id: 'open', name: 'Each time I open it', about: 'A different theme waiting every time.' },
  { id: 'answer', name: 'After every answer', about: 'The number behind each show mixes with the theme you’re wearing to make the next one. It never runs out.' },
  { id: 'whim', name: 'Any moment', about: 'After every answer, and whenever it feels like it.' },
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
  const pick = (look: string) => lookStore.set({ look, everyOpen: false });
  const change = changeOf(s);
  const badge = (icon: 'dice') => <View style={{ position: 'absolute', right: -4, top: -4, width: 34, height: 34, borderRadius: 17, backgroundColor: t.keys.go.face, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.outline }}><Icon name={icon} size={20} color={t.keys.go.ink} /></View>;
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
          <Text accessibilityRole="header" style={{ color: t.bodyInk, fontFamily: t.font.bold, fontSize: 28 * t.font.scale }}>Themes</Text>
          <Pressable testID="close-looks" accessibilityRole="button" accessibilityLabel="Back to the calculator" hitSlop={10} onPress={onClose} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={26} color={t.bodyInk} /></Pressable>
        </View>
        {heading('A number, or a word')}
        <NumberLab />

        {heading('Ready-made')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {me && card('mine', themeOf('mine', s), me.name, s.look === 'mine', () => pick('mine'))}
          {LOOKS.map((l) => card(l.id, l, l.name, s.look === l.id, () => pick(l.id)))}
          {card('surprise', s.look === 'made' || s.look === 'endless' ? themeOf(s.look, s) : madeTheme(s.shelf[0] ?? s.made), 'Surprise me', s.look === 'made' || s.look === 'endless', surprise, badge('dice'))}
        </View>

        {heading('Change by itself?')}
        <View style={{ marginHorizontal: -16 }}><Choices<Change> label="When the theme changes" value={change} options={CHANGES} onChange={setChange} /></View>
        <Label>{CHANGES.find((c) => c.id === change)!.about}</Label>
        {s.look === 'endless' && s.flow?.about ? <Label dim>{s.flow.about}</Label> : null}

        {heading('Mix two')}
        <Mixer />

        {s.shelf.length > 0 && (
          <>
            {heading('Lately')}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              {s.shelf.map((m) => <Pressable key={m.code} testID="lately" accessibilityRole="button" accessibilityLabel={`Wear ${m.name}`} onPress={() => wearMade(m)} style={{ width: 84, alignItems: 'center', gap: 4 }}><MiniCalc t={madeTheme(m)} w={80} /><Text numberOfLines={1} style={{ color: t.bodyInk, fontFamily: t.font.regular, fontSize: 13 * t.font.scale }}>{m.name}</Text></Pressable>)}
            </ScrollView>
          </>
        )}

        {heading(me ? `${me.name}’s theme` : 'Your name is a theme too')}
        {me && !editing ? (
          <>
            {parent && me.kept.length > 0 && <Label>{`Your ${me.kept.map((k) => (k as string) === 'shape' ? 'key shape' : (k as string) === 'face' ? 'lettering' : (k as string) === 'pattern' ? 'wallpaper' : (k as string) === 'pack' ? 'effects' : k).join(' and ')} came from ${parent.name}.`}</Label>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button quiet title="Change name" onPress={() => setEditing(true)} />
              <Button quiet title="Next number along" onPress={() => lookStore.set({ me: growMe(me.name, me.turn + 1, s.chain), look: 'mine' })} />
            </View>
          </>
        ) : <Rename key={String(editing)} onDone={() => { setEditing(false); onClose(); }} />}

        {heading('Pass it on')}
        <Label>{me ? 'Whoever opens your link types their name and gets their own theme. It keeps two things from yours, and theirs carries on to the next person.' : 'Add your name first. Then your link starts the chain.'}</Label>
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
      </ScrollView>
    </View>
  );
}
