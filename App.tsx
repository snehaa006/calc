import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { InkContext, ThemeContext, useTheme } from './src/look/theme';
import { Backdrop } from './src/look/Backdrop';
import { Icon } from './src/look/sprites';
import { loadFace } from './src/look/useFace';
import { Overlay } from './src/fx/Overlay';
import { StageHost } from './src/fx/Stage';
import { stageStore } from './src/state/stage';
import { useCurtain } from './src/fx/Curtain';
import { catchUp, evolve, growMe, lookStore, setStill, surprise, themeOf, watchInvites } from './src/state/look';
import { calcStore } from './src/state/calc';
import { toText } from './src/math/cells';
import { bus } from './src/fx/bus';
import { LookSheet } from './src/screens/LookSheet';
import { Welcome } from './src/screens/Welcome';
import { dock, inPopup } from './src/state/browser';
import { restoreAll, useStore } from './src/state/store';
import { Tab, appStore } from './src/state/app';
import { blur, fields, focusField, press } from './src/state/fields';
import { graphStore } from './src/state/graph';
import { Keypad } from './src/keypad/Keypad';
import { performers } from './src/keypad/Key';
import { tick } from './src/fx/tick';
import { CalcScreen } from './src/screens/CalcScreen';
import { GraphScreen } from './src/screens/GraphScreen';
import { TricksScreen } from './src/screens/TricksScreen';
import { SolveScreen } from './src/screens/SolveScreen';
import { MatrixScreen } from './src/screens/MatrixScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { ConvertScreen } from './src/screens/ConvertScreen';

SplashScreen.preventAutoHideAsync().catch(() => {});

const TABS: { id: Tab; name: string; screen: React.ComponentType }[] = [
  { id: 'calc', name: 'Calc', screen: CalcScreen }, { id: 'tricks', name: 'Tricks', screen: TricksScreen }, { id: 'graph', name: 'Graph', screen: GraphScreen }, { id: 'solve', name: 'Solve', screen: SolveScreen },
  { id: 'matrix', name: 'Matrix', screen: MatrixScreen }, { id: 'stats', name: 'Stats', screen: StatsScreen }, { id: 'convert', name: 'Convert', screen: ConvertScreen },
];

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    (async () => {
      const calmer = AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
      await restoreAll();
      catchUp();
      freshen();
      const now = lookStore.get();
      await Promise.all([loadFace(themeOf(now.look, now)), calmer]);
      open(appStore.get().tab);
      setReady(true);
      SplashScreen.hideAsync().catch(() => {});
    })();
  }, []);
  if (!ready) return null;
  return <SafeAreaProvider><Dressed /></SafeAreaProvider>;
}

/** "New look every time I open it": your own look grows a new version, any other becomes a surprise. */
function freshen() {
  const s = lookStore.get();
  if (!s.everyOpen) return;
  if (s.look === 'mine' && s.me) lookStore.set({ me: growMe(s.me.name, s.me.turn + 1, s.chain) });
  else if (s.look === 'endless') evolve(null);
  else surprise();
}

/** Keeps an endless look moving: on a whim if it's allowed to, and after answers that weren't performed. The stage sees to the rest. */
function useEvolution() {
  useEffect(() => {
    const last = () => calcStore.get().history[calcStore.get().history.length - 1];
    let seen = last()?.id, wait: ReturnType<typeof setTimeout> | undefined, quiet = 0;
    const offCalc = calcStore.subscribe(() => {
      const h = last();
      if (!h || h.id === seen) return;
      seen = h.id;
      quiet = 0;
      if (h.number) return;
      clearTimeout(wait);
      // Let the answer have its moment first.
      wait = setTimeout(() => evolve(toText(h.lines[0] ?? h.row)), 1300);
    });
    const offPress = bus.on('press', () => { if (lookStore.get().pace === 'whim' && ++quiet > 5 && Math.random() < 0.12) { quiet = 0; evolve(null); } });
    return () => { offCalc(); offPress(); clearTimeout(wait); };
  }, []);
}

function Dressed() {
  const s = useStore(lookStore, (x) => x), { look, me, chaos } = s;
  useEvolution();
  const { width, height } = useWindowDimensions();
  const { theme, curtain } = useCurtain(themeOf(look, s), () => chaos === 'calm' || !!stageStore.get().act, width, height);
  return (
    <ThemeContext.Provider value={theme}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: theme.body }}>
        <Shell />
        <Overlay w={width} h={height} name={look === 'mine' || look === 'endless' ? me?.name : undefined} />
        {curtain}
        <StageHost w={width} h={height} />
      </View>
    </ThemeContext.Provider>
  );
}

/** Each tab opens ready to type where that makes sense. */
function open(tab: Tab) {
  appStore.set({ tab });
  if (tab === 'calc') focusField('calc', 'calc');
  else if (tab === 'graph') focusField(graphStore.get().curves[0]?.id ?? 'g1', 'graph');
  else blur();
}

function Shell() {
  const t = useTheme();
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { met, invite, sheet } = useStore(lookStore, (s) => s);
  useEffect(() => watchInvites(blur), []);
  const greeting = !met || !!invite;
  useEffect(() => { if (greeting || sheet) blur(); }, [greeting, sheet]);
  const size = (width < 350 ? 12 : width < 380 ? 13 : width < 430 ? 14 : 15) * t.font.scale * (t.font.scale > 1.3 ? 0.88 : 1) * (inPopup ? 0.9 : 1);
  const tab = useStore(appStore, (s) => s.tab);
  const focus = useStore(fields, (s) => s.focus);
  // The row of tabs scrolls; keep the chosen one in view.
  const tabs = useRef<React.ComponentRef<typeof ScrollView>>(null), spots = useRef<Record<string, number>>({});
  useEffect(() => { const go = setTimeout(() => tabs.current?.scrollTo({ x: Math.max(0, (spots.current[tab] ?? 0) - 90), animated: true }), 60); return () => clearTimeout(go); }, [tab]);
  useHardwareKeys();
  const Screen = TABS.find((x) => x.id === tab)!.screen;
  return (
    <InkContext.Provider value={{ ink: t.bodyInk, dim: t.bodyDim }}>
    <View style={[styles.outer, { backgroundColor: t.body }]}>
      <Backdrop t={t} w={width} h={height} />
      <View style={[styles.app, { paddingTop: inset.top, paddingBottom: focus ? 0 : inset.bottom }]}>
        <View style={styles.bar}>
          <ScrollView ref={tabs} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ flex: 1 }} contentContainerStyle={styles.tabs} keyboardShouldPersistTaps="always">
            {TABS.map((x) => (
              <Pressable key={x.id} testID={`tab-${x.id}`} accessibilityRole="tab" accessibilityState={{ selected: tab === x.id }} onLayout={(e) => { spots.current[x.id] = e.nativeEvent.layout.x; }} onPress={() => { tick(); open(x.id); }} style={styles.tab}>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ paddingHorizontal: 1, fontFamily: tab === x.id ? t.font.bold : t.font.regular, fontSize: size, color: tab === x.id ? t.bodyInk : t.bodyDim }}>{x.name}</Text>
                <View style={{ height: 3, width: 22, borderRadius: 2, marginTop: 4, backgroundColor: tab === x.id ? t.bodyInk : 'transparent' }} />
              </Pressable>
            ))}
          </ScrollView>
          {inPopup && <Pressable testID="dock" accessibilityRole="button" accessibilityLabel="Dock at the side so it stays open" hitSlop={4} onPress={dock} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}><Icon name="dock" size={21} color={t.bodyInk} /></Pressable>}
          <Pressable testID="looks" accessibilityRole="button" accessibilityLabel="Change the look" hitSlop={8} onPress={() => { tick(); lookStore.set({ sheet: true }); }} style={{ width: 34, height: 34, borderRadius: t.shape === 'pixel' || t.shape === 'comic' ? 5 : 17, backgroundColor: t.keys.go.face, borderWidth: 2, borderColor: t.outline, alignItems: 'center', justifyContent: 'center' }}><Icon name="look" size={19} color={t.keys.go.ink} /></Pressable>
        </View>
        <Screen />
        {focus && <Keypad />}
      </View>
      {sheet && <LookSheet onClose={() => { lookStore.set({ sheet: false }); open(appStore.get().tab); }} />}
      {greeting && <Welcome onDone={() => open(appStore.get().tab)} />}
    </View>
    </InkContext.Provider>
  );
}

/** Lets a real keyboard type into the focused field in the browser. */
function useHardwareKeys() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // Someone moving through the buttons with Tab keeps Enter and Space for pressing them.
    let tabbing = false;
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Tab') { tabbing = true; return; }
      if (e.metaKey || e.ctrlKey || e.altKey || !fields.get().focus || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (tabbing && (e.key === 'Enter' || e.key === ' ')) return;
      const act = { Enter: 'enter', Backspace: 'del', Delete: 'clear', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'clear' }[e.key];
      if (act) press({ do: act as 'enter' });
      else if (/^[\w+\-*/^().,=<>!%|' {}]$/.test(e.key)) press({ do: 'char', c: e.key });
      else return;
      performers.get(PLAYS[e.key] ?? e.key)?.();
      tabbing = false;
      (document.activeElement as HTMLElement | null)?.blur();
      e.preventDefault();
      e.stopPropagation();
    };
    const point = () => { tabbing = false; };
    window.addEventListener('keydown', down, true);
    window.addEventListener('pointerdown', point, true);
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('pointerdown', point, true); };
  }, []);
}

const PLAYS: Record<string, string> = { '+': 'Plus', '-': 'Minus', '*': 'Times', '/': 'Divided by', '.': 'Decimal point', '=': 'Equals sign', '(': 'Open bracket', ')': 'Close bracket', '^': 'To the power of', '%': 'Percent', '!': 'Factorial', ',': 'Comma', Enter: 'Calculate', Backspace: 'Delete', Delete: 'Clear', Escape: 'Clear', ArrowLeft: 'Move left', ArrowRight: 'Move right' };

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center' },
  app: { flex: 1, width: '100%', maxWidth: 520 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 10 },
  tabs: { flexGrow: 1, justifyContent: 'space-between', alignItems: 'center', paddingLeft: 4, paddingRight: 6 },
  tab: { alignItems: 'center', paddingTop: 10, paddingBottom: 6, paddingHorizontal: 3, minHeight: 44 },
});
