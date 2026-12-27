import { useEffect, useState } from 'react';
import * as Font from 'expo-font';
import { FACES } from './fonts';
import type { Theme } from './theme';

/** Fetch a look's lettering the first time it is worn. A failed download just means a plainer font. */
export const loadFace = (t: Theme): Promise<void> => Font.loadAsync(t.font.files).catch(() => {});
export const loadAllFaces = () => Promise.all(Object.values(FACES).map((f) => Font.loadAsync(f.files).catch(() => {})));

export function useFace(t: Theme): boolean {
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => { let on = true; loadFace(t).then(() => { if (on) setReady(t.id); }); return () => { on = false; }; }, [t]);
  return ready === t.id;
}
