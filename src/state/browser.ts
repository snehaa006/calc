/** What changes when the calculator runs as a browser extension. Everywhere else these are all off. */
import { Platform } from 'react-native';

type Chrome = {
  runtime?: { getURL: (path: string) => string };
  windows?: { getCurrent: (f: (w: { id?: number }) => void) => void };
  sidePanel?: { open: (o: { windowId: number }) => Promise<void> };
  tabs?: { create: (o: { url: string }) => void };
};
const web = Platform.OS === 'web' && typeof window !== 'undefined';
const chrome = web ? (globalThis as { chrome?: Chrome }).chrome : undefined;

export const inExtension = web && /^(chrome|moz)-extension:$/.test(window.location.protocol);
/** The toolbar popup closes as soon as you click elsewhere; the side panel and a tab stay open. */
export const inPopup = inExtension && window.location.pathname.endsWith('/popup.html');

// Asked for up front: the panel may only open in direct response to a click, with no waiting in between.
let here: number | undefined;
if (inPopup) chrome?.windows?.getCurrent((w) => { here = w.id; });

export function openTab() { chrome?.tabs?.create({ url: chrome.runtime!.getURL('panel.html') }); window.close(); }
/** Move from the popup to the browser's side panel, or to a tab where there is no side panel. */
export async function dock() {
  if (!chrome?.sidePanel || here === undefined) { openTab(); return; }
  try { await chrome.sidePanel.open({ windowId: here }); window.close(); } catch { openTab(); }
}
