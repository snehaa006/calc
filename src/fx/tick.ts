import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const FEEL = Object.values(Haptics.ImpactFeedbackStyle);
/** A tap you can feel, and not the same one each time. */
export const tick = (same = false) => { if (Platform.OS !== 'web') Haptics.impactAsync(same ? Haptics.ImpactFeedbackStyle.Light : FEEL[Math.floor(Math.random() * FEEL.length)]).catch(() => {}); };
export const cheer = () => { if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };
export const buzz = () => { if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}); };
