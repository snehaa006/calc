import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular';
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium';
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold';
import { STIXTwoText_400Regular } from '@expo-google-fonts/stix-two-text/400Regular';
import { STIXTwoText_400Regular_Italic } from '@expo-google-fonts/stix-two-text/400Regular_Italic';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeContext, light, useTheme } from './src/theme/theme';
import { restoreAll, useStore } from './src/state/store';
import { Tab, appStore } from './src/state/app';
import { blur, fields, focusField, press } from './src/state/fields';
import { graphStore } from './src/state/graph';
import { Keypad } from './src/keypad/Keypad';
import { tick } from './src/keypad/Key';
import { CalcScreen } from './src/screens/CalcScreen';
import { GraphScreen } from './src/screens/GraphScreen';
import { SolveScreen } from './src/screens/SolveScreen';
import { MatrixScreen } from './src/screens/MatrixScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { ConvertScreen } from './src/screens/ConvertScreen';

SplashScreen.preventAutoHideAsync().catch(() => {});

const TABS: { id: Tab; name: string; screen: React.ComponentType }[] = [
  { id: 'calc', name: 'Calc', screen: CalcScreen }, { id: 'graph', name: 'Graph', screen: GraphScreen }, { id: 'solve', name: 'Solve', screen: SolveScreen },
  { id: 'matrix', name: 'Matrix', screen: MatrixScreen }, { id: 'stats', name: 'Stats', screen: StatsScreen }, { id: 'convert', name: 'Convert', screen: ConvertScreen },
];

export default function App() {
  const [fonts, fontError] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_600SemiBold, STIXTwoText_400Regular, STIXTwoText_400Regular_Italic });
  const [restored, setRestored] = useState(false);
  const ready = (fonts || !!fontError) && restored;
  useEffect(() => { restoreAll().finally(() => { open(appStore.get().tab); setRestored(true); }); }, []);
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;
  return <SafeAreaProvider><ThemeContext.Provider value={light}><StatusBar style="dark" /><Shell /></ThemeContext.Provider></SafeAreaProvider>;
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
  const narrow = useWindowDimensions().width < 350;
  const tab = useStore(appStore, (s) => s.tab);
  const focus = useStore(fields, (s) => s.focus);
  useHardwareKeys();
  const Screen = TABS.find((x) => x.id === tab)!.screen;
  return (
    <View style={[styles.outer, { backgroundColor: t.body }]}>
      <View style={[styles.app, { paddingTop: inset.top, paddingBottom: focus ? 0 : inset.bottom }]}>
        <View accessibilityRole="tablist" style={styles.tabs}>
          {TABS.map((x) => (
            <Pressable key={x.id} testID={`tab-${x.id}`} accessibilityRole="tab" accessibilityState={{ selected: tab === x.id }} onPress={() => { tick(); open(x.id); }} style={styles.tab}>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontFamily: tab === x.id ? t.font.bold : t.font.regular, fontSize: narrow ? 13.5 : 15, color: tab === x.id ? t.ink : t.dim }}>{x.name}</Text>
              <View style={{ height: 3, width: 22, borderRadius: 2, marginTop: 4, backgroundColor: tab === x.id ? t.accent : 'transparent' }} />
            </Pressable>
          ))}
        </View>
        <Screen />
        {focus && <Keypad />}
      </View>
    </View>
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
      if (e.metaKey || e.ctrlKey || e.altKey || !fields.get().focus) return;
      if (tabbing && (e.key === 'Enter' || e.key === ' ')) return;
      const act = { Enter: 'enter', Backspace: 'del', Delete: 'clear', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'clear' }[e.key];
      if (act) press({ do: act as 'enter' });
      else if (/^[\w+\-*/^().,=<>!%|' {}]$/.test(e.key)) press({ do: 'char', c: e.key });
      else return;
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

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center' },
  app: { flex: 1, width: '100%', maxWidth: 520 },
  tabs: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  tab: { alignItems: 'center', paddingTop: 10, paddingBottom: 6, paddingHorizontal: 5, minHeight: 44 },
});
