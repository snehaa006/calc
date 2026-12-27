/** Which look is on, who it belongs to, and the chain of people who had it before. */
import { Platform } from 'react-native';
import { createStore } from './store';
import { Genes, Trait, Vibe, decode, dress, encode, grow } from '../look/genes';
import { LOOKS, Theme } from '../look/theme';

export type Person = { name: string; genes: string };
export type Me = { name: string; vibe: Vibe | null; turn: number; genes: string; kept: Trait[] };
export type Chaos = 'calm' | 'wild' | 'unhinged';
let still = false;
/** Phones set to reduce motion stay calm until their owner picks a wilder setting. */
export const setStill = (v: boolean) => { still = v; };
export const chaosNow = (): Chaos => { const s = lookStore.get(); return still && !s.pickedChaos ? 'calm' : s.chaos; };
type State = {
  look: string; surprise: string; me: Me | null; chain: Person[]; before: number; chaos: Chaos; pickedChaos: boolean; everyOpen: boolean; met: boolean;
  sheet: boolean; invite: Person[] | null; inviteBefore: number;
};
export const lookStore = createStore<State>(
  { look: 'classic', surprise: '000000', me: null, chain: [], before: 0, chaos: 'wild', pickedChaos: false, everyOpen: false, met: false, sheet: false, invite: null, inviteBefore: 0 },
  { key: 'look', pick: ({ sheet: _s, invite: _i, inviteBefore: _b, ...s }) => s },
);

/** Where shared links open. Friends don't need the app: the web version runs in any browser. */
export const SITE = 'https://calc-all-in-one.snehagupta.workers.dev/';
const LONGEST = 8;
const clean = (s: string) => s.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e<>]/g, '').trim().slice(0, 18);

const cache = new Map<string, Theme>();
export function themeOf(look: string, surprise: string, me: Me | null): Theme {
  const id = look === 'mine' && me ? `mine:${me.genes}:${me.name}` : look === 'surprise' ? `s:${surprise}` : look;
  const hit = cache.get(id);
  if (hit) return hit;
  const g = look === 'mine' && me ? decode(me.genes) : look === 'surprise' ? decode(surprise) : null;
  const t = g ? dress(g, look === 'mine' && me ? me.name : 'Surprise') : LOOKS.find((x) => x.id === look) ?? LOOKS[0];
  cache.set(id, t);
  return t;
}
export const personTheme = (p: Person): Theme => { const g = decode(p.genes); return g ? dress(g, p.name) : LOOKS[0]; };

/** Grow a look for someone, handing down two traits from whoever is last in the chain. */
export function growMe(name: string, vibe: Vibe | null, turn: number, chain: Person[]): Me {
  const parent = chain.length ? decode(chain[chain.length - 1].genes) : null;
  const { genes, kept } = grow(name, vibe, turn, parent ?? undefined);
  return { name: clean(name), vibe, turn, genes: encode(genes), kept };
}
export function randomLook(): string {
  const now = lookStore.get().surprise;
  let g: Genes;
  do { g = grow(String(Math.random()), null).genes; } while (encode(g) === now || g.palette === decode(now)?.palette);
  return encode(g);
}

const to64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const from64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export function shareLink(me: Me, chain: Person[], before: number): string {
  const all = [...chain, { name: me.name, genes: me.genes }], kept = all.slice(-LONGEST);
  return `${SITE}#pass=${to64(JSON.stringify([before + all.length - kept.length, ...kept.map((p) => [p.name, p.genes])]))}`;
}
/** Read a shared link. Anything malformed is simply not an invitation. */
export function readInvite(url: string): { chain: Person[]; before: number } | null {
  const m = /[#&]pass=([\w-]{8,1200})/.exec(url);
  if (!m) return null;
  try {
    const [before, ...rest] = JSON.parse(from64(m[1])) as [unknown, ...unknown[]];
    const chain = rest.slice(0, LONGEST).map((p) => (Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string' && decode(p[1]) && clean(p[0]) ? { name: clean(p[0]), genes: p[1] } : null));
    if (!chain.length || chain.some((p) => !p)) return null;
    return { chain: chain as Person[], before: Number.isInteger(before) && (before as number) >= 0 && (before as number) < 1e6 ? (before as number) : 0 };
  } catch { return null; }
}

/** On the web, look for "#pass=…" when the page opens or its address changes. */
export function watchInvites(found: () => void): () => void {
  if (Platform.OS !== 'web') return () => {};
  const check = () => {
    const got = readInvite(window.location.hash);
    if (!got) return;
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch { /* framed pages may refuse */ }
    lookStore.set({ invite: got.chain, inviteBefore: got.before });
    found();
  };
  check();
  window.addEventListener('hashchange', check);
  return () => window.removeEventListener('hashchange', check);
}
