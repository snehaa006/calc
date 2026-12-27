/** Announces what just happened so keys, buddies and effects can react on their own. */
import { Platform } from 'react-native';

/** The browser has no native animation thread. */
export const native = Platform.OS !== 'web';

export type Press = { id: string; x: number; y: number; w: number; h: number; gx: number; gy: number; label: string; color: string };
type Events = {
  press: Press;
  /** One event that every key joins in on. */
  board: { name: string; from: Press; seed: number };
  answer: { x: number; y: number };
  oops: null;
  think: null;
  burst: { kind: string; x: number; y: number; w: number; label: string; color: string; seed: number };
  cameo: { seed: number };
};
const subs = new Map<string, Set<(e: never) => void>>();
export const bus = {
  on<K extends keyof Events>(k: K, f: (e: Events[K]) => void) {
    const set = subs.get(k) ?? new Set();
    subs.set(k, set);
    set.add(f as (e: never) => void);
    return () => { set.delete(f as (e: never) => void); };
  },
  emit<K extends keyof Events>(k: K, e: Events[K]) { subs.get(k)?.forEach((f) => (f as (e: Events[K]) => void)(e)); },
};
