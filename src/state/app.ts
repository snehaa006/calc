import { createStore } from './store';
export type Tab = 'calc' | 'tricks' | 'graph' | 'solve' | 'matrix' | 'stats' | 'convert';
export const appStore = createStore<{ tab: Tab }>({ tab: 'calc' }, { key: 'app', pick: (s) => s });
