// Is the panel on screen (openspec keep-panel-alive)? Closed while its sound player holds a source, the panel is hidden
// by the extension instead of unloaded (apps/extension/src/panel-core.js): the app goes on (a video plays on) but is
// « closed » for everything else — the extension icon's badge counts again, the connection lets go after 30 s as in a
// hidden tab, the presence follows. Inside the hidden frame `document.hidden` stays false: the panel says it, over the
// extension's messaging (a page can't write it), naming its frame by the id it put in its address (`&panel=`).
// `away()` is the one question: the tab hidden, or the panel hidden.
import { isPanelState, PANEL_PARAM } from '@slopesque/shared';

let hidden = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(f => f());

/** The panel hidden by the extension (kept alive by its sound). */
export const panelHidden = () => hidden;
/** Not on screen: its tab hidden, or the panel hidden. */
export const away = () => document.hidden || hidden;

/** Calls `f` each time `away()` may have changed; the function returned stops. */
export function onAway(f: () => void): () => void {
  listeners.add(f);
  document.addEventListener('visibilitychange', f);
  return () => {
    listeners.delete(f);
    document.removeEventListener('visibilitychange', f);
  };
}

/** Follows what the panel says (once, at the start; nothing outside the extension's panel). */
export function followPanel(): () => void {
  const id = new URLSearchParams(location.search).get(PANEL_PARAM);
  if (!id || typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return () => undefined;
  const take = (m: unknown, sender: chrome.runtime.MessageSender) => {
    // the panel's content script: from this extension, in a tab, about this frame
    if (!isPanelState(m) || m.panel !== id || sender.id !== chrome.runtime.id || !sender.tab) return;
    if (m.kept === hidden) return;
    hidden = m.kept;
    changed();
  };
  chrome.runtime.onMessage.addListener(take);
  return () => chrome.runtime.onMessage.removeListener(take);
}
