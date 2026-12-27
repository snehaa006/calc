import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Store<T> = { get: () => T; set: (next: Partial<T> | ((s: T) => Partial<T>)) => void; subscribe: (f: () => void) => () => void };

const saved: { key: string; store: Store<any>; pick: (s: any) => unknown }[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

/** A small shared store. With `persist`, what `pick` returns survives closing the app. */
export function createStore<T extends object>(initial: T, persist?: { key: string; pick: (s: T) => Partial<T> }): Store<T> {
  let state = initial;
  const subs = new Set<() => void>();
  const store: Store<T> = {
    get: () => state,
    set: (next) => {
      state = { ...state, ...(typeof next === 'function' ? next(state) : next) };
      subs.forEach((f) => f());
      if (persist) { clearTimeout(timer); timer = setTimeout(saveAll, 400); }
    },
    subscribe: (f) => { subs.add(f); return () => subs.delete(f); },
  };
  if (persist) saved.push({ key: persist.key, store, pick: persist.pick });
  return store;
}

export function useStore<T extends object, R>(store: Store<T>, select: (s: T) => R): R {
  const get = () => select(store.get());
  return useSyncExternalStore(store.subscribe, get, get);
}

// A popup can vanish the moment you click away, so save straight away when the page is hidden.
if (typeof document !== 'undefined') {
  const now = () => { if (timer !== undefined) { clearTimeout(timer); saveAll(); } };
  window.addEventListener('pagehide', now);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') now(); });
}

async function saveAll() {
  timer = undefined;
  try { await AsyncStorage.setItem('calculator-v1', JSON.stringify(Object.fromEntries(saved.map((s) => [s.key, s.pick(s.store.get())])))); } catch { /* storage may be unavailable; the app works without it */ }
}
export async function restoreAll() {
  try {
    const raw = await AsyncStorage.getItem('calculator-v1');
    if (!raw) return;
    const data = JSON.parse(raw);
    for (const s of saved) if (data[s.key]) s.store.set(data[s.key]);
  } catch { /* start fresh */ }
}
