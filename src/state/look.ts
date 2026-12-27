/** Which look is on, how it changes, who it belongs to, and the chain of people who had it before. */
import { Platform } from 'react-native';
import { createStore } from './store';
import { HAND_RECIPES, Vibe, dress, grow, readCode, short } from '../look/genes';
import { Origin, Recipe, Trait, breed, decode, numberFrom, toCode } from '../look/recipe';
import { LOOKS, Theme } from '../look/theme';

export type Person = { name: string; genes: string };
export type Me = { name: string; vibe: Vibe | null; turn: number; genes: string; kept: Trait[] };
export type Chaos = 'calm' | 'wild' | 'unhinged';
/** A look made here: from a number, a word, a mix or an earlier generation. `digits` is the number it was made from. */
export type Made = { code: string; name: string; digits?: string; about?: string };
/** The look that never settles. Each generation is bred from the last one and whatever was just worked out. */
export type Flow = Made & { gen: number };
export type Pace = 'answer' | 'whim';

let still = false;
/** Phones set to reduce motion stay calm until their owner picks a wilder setting. */
export const setStill = (v: boolean) => { still = v; };
export const chaosNow = (): Chaos => { const s = lookStore.get(); return still && !s.pickedChaos ? 'calm' : s.chaos; };
export type LookState = {
  /** A hand-made look's id, 'mine', 'made' or 'endless'. */
  look: string; made: Made; flow: Flow | null; pace: Pace; shelf: Made[];
  me: Me | null; chain: Person[]; before: number; chaos: Chaos; pickedChaos: boolean; everyOpen: boolean; met: boolean;
  sheet: boolean; invite: Person[] | null; inviteBefore: number;
};
const CLASSIC = toCode(HAND_RECIPES.classic);
export const lookStore = createStore<LookState>(
  { look: 'classic', made: { code: CLASSIC, name: 'Classic' }, flow: null, pace: 'answer', shelf: [], me: null, chain: [], before: 0, chaos: 'wild', pickedChaos: false, everyOpen: false, met: false, sheet: false, invite: null, inviteBefore: 0 },
  { key: 'look', pick: ({ sheet: _s, invite: _i, inviteBefore: _b, ...s }) => s },
);

/** Where shared links open. Friends don't need the app: the web version runs in any browser. */
export const SITE = 'https://calc-all-in-one.snehagupta.workers.dev/';
const LONGEST = 8, SHELF = 12;
const clean = (s: string) => s.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e<>]/g, '').trim().slice(0, 18);

const cache = new Map<string, Theme>();
export function madeTheme(m: Made): Theme {
  const id = `${m.code}|${m.name}|${m.digits ?? ''}`, had = cache.get(id);
  if (had) return had;
  // A hand-made look that hasn't evolved yet is still that look.
  const own = LOOKS.find((l) => l.name === m.name && toCode(HAND_RECIPES[l.id]) === m.code), g = readCode(m.code), t = own ?? (g ? dress(g, m.name, m.digits) : LOOKS[0]);
  if (cache.size > 80) cache.delete(cache.keys().next().value!);
  cache.set(id, t);
  return t;
}
export function themeOf(look: string, s: Pick<LookState, 'made' | 'flow' | 'me'>): Theme {
  if (look === 'mine' && s.me) return madeTheme({ code: s.me.genes, name: s.me.name });
  if (look === 'made') return madeTheme(s.made);
  if (look === 'endless' && s.flow) return madeTheme(s.flow);
  return LOOKS.find((x) => x.id === look) ?? LOOKS[0];
}
export const personTheme = (p: Person): Theme => madeTheme({ code: p.genes, name: p.name });
/** The recipe behind whatever `look` names, so anything can be mixed with anything. */
export function recipeOf(look: string, s: Pick<LookState, 'made' | 'flow' | 'me'>): Recipe {
  const code = look === 'mine' ? s.me?.genes : look === 'made' ? s.made.code : look === 'endless' ? s.flow?.code : undefined;
  return (code ? readCode(code) : HAND_RECIPES[look]) ?? HAND_RECIPES.classic;
}

/** Any recipe at all, with a few layers more often than not. */
export function anyRecipe(rnd: () => number = Math.random): Recipe { return decode(BigInt(1 + Math.floor(rnd() * 8) + Array.from({ length: 36 + Math.floor(rnd() * 24) }, () => Math.floor(rnd() * 10)).join(''))); }
const keep = (shelf: Made[], m: Made): Made[] => [{ code: m.code, name: m.name, digits: m.digits, about: m.about }, ...shelf.filter((x) => x.code !== m.code)].slice(0, SHELF);
export const wearMade = (made: Made) => lookStore.set((s) => ({ look: 'made', made, shelf: keep(s.shelf, made) }));
export function surprise() { const r = anyRecipe(), code = toCode(r); wearMade({ code, name: `No. ${short(BigInt(readDigits(code)))}` }); }
const readDigits = (code: string) => { let v = BigInt(0); for (const c of code.slice(1)) v = v * BigInt(36) + BigInt(parseInt(c, 36)); return v.toString(); };

const PARTS: Partial<Record<Trait, string>> = { colours: 'colours', 'key shape': 'keys', wallpaper: 'wallpaper', lettering: 'lettering', head: 'face', effects: 'effects' };
/** "colours and keys from 9,118" */
export const whatCame = (from: Origin, side: Origin[Trait]) => (Object.keys(PARTS) as Trait[]).filter((k) => from[k] === side).map((k) => PARTS[k]!);
export const listOf = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}` : x[0] ?? '');

/**
 * One more generation. The look on screen is one parent; the number just worked out is the other,
 * or a stranger if there isn't one. Chance picks who gives what, so there is no way to know what comes.
 */
export function nextGeneration(now: Flow, text: string | null, rnd: () => number = Math.random): Flow {
  const n = text ? numberFrom(text) : null, other = n === null ? anyRecipe(rnd) : decode(n);
  const { child, from } = breed(readCode(now.code) ?? HAND_RECIPES.classic, other, rnd), gen = now.gen + 1, given = whatCame(from, 'b');
  const who = n === null ? 'a stranger' : `the number ${short(n)}`;
  return { code: toCode(child), name: `Generation ${gen.toLocaleString('en-US')}`, gen, about: `${now.gen ? `Generation ${now.gen.toLocaleString('en-US')}` : now.name} crossed with ${who}${given.length ? `, which gave it its ${listOf(given)}` : ''}.` };
}
export function evolve(text: string | null) {
  const s = lookStore.get();
  if (s.look !== 'endless' || !s.flow) return;
  const flow = nextGeneration(s.flow, text);
  lookStore.set({ flow, shelf: keep(s.shelf, flow) });
}
/** Start evolving from whatever is being worn now. */
export function goEndless() {
  const s = lookStore.get();
  if (s.look === 'endless') { evolve(null); return; }
  lookStore.set({ look: 'endless', flow: { code: toCode(recipeOf(s.look, s)), name: themeOf(s.look, s).name, gen: 0 } });
  evolve(null);
}
/** People from before looks could evolve start evolving from the one they had. */
export function catchUp() {
  const s = lookStore.get() as LookState & { surprise?: string };
  if (s.flow || !s.met) return;
  const code = s.look === 'surprise' && s.surprise && readCode(s.surprise) ? s.surprise : toCode(recipeOf(s.look, s)), name = s.look === 'surprise' ? 'Surprise' : themeOf(s.look, s).name;
  const start = { code: toCode(readCode(code)!), name, gen: 0 };
  lookStore.set(s.chaos === 'calm' ? { flow: start, ...(s.look === 'surprise' ? { look: 'made', made: start } : {}) } : { flow: start, look: 'endless' });
}

/** Grow a look for someone, handing down two traits from whoever is last in the chain. */
export function growMe(name: string, vibe: Vibe | null, turn: number, chain: Person[]): Me {
  const parent = chain.length ? readCode(chain[chain.length - 1].genes) : null;
  const { recipe, kept } = grow(name, vibe, turn, parent ?? undefined);
  return { name: clean(name), vibe, turn, genes: toCode(recipe), kept };
}

const to64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const from64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export function shareLink(me: Me, chain: Person[], before: number): string {
  const all = [...chain, { name: me.name, genes: me.genes }], kept = all.slice(-LONGEST);
  return `${SITE}#pass=${to64(JSON.stringify([before + all.length - kept.length, ...kept.map((p) => [p.name, p.genes])]))}`;
}
/** Read a shared link. Anything malformed is simply not an invitation. */
export function readInvite(url: string): { chain: Person[]; before: number } | null {
  const m = /[#&]pass=([\w-]{8,6000})/.exec(url);
  if (!m) return null;
  try {
    const [before, ...rest] = JSON.parse(from64(m[1])) as [unknown, ...unknown[]];
    const chain = rest.slice(0, LONGEST).map((p) => (Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string' && readCode(p[1]) && clean(p[0]) ? { name: clean(p[0]), genes: p[1] } : null));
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
