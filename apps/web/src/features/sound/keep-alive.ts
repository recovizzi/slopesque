// What the header's player holds, told to the extension's panel (openspec keep-panel-alive): closed while a source is
// in the player, the panel is hidden instead of unloaded (apps/extension/src/panel-core.js) — with no limit while a
// source plays and is heard, 10 min while they are all paused or ended, unloaded at once when none is left. Any
// source counts (the Navigateur's sites, the chat's YouTube player…). Slopesque's own mute changes nothing
// (`audible` is the page's level): muted, the source still plays. Posted to the parent as `slp-panel-close` is (the
// panel checks it comes from its frame), each time it changes.
import type { PanelMedia, PanelMediaMessage } from '@slopesque/shared';
import { useSound, type MediaSource } from './store';

/** The player's sources → what keeps the panel. */
export function keepOf(sources: readonly MediaSource[]): PanelMedia {
  if (sources.some(s => s.state === 'playing' && s.audible)) return 'playing';
  return sources.length ? 'held' : 'none';
}

/** In the panel (a frame of the page): its parent hears each change; the function returned stops. */
export function reportToPanel(post: (m: PanelMediaMessage) => void): () => void {
  let last: PanelMedia = 'none'; // the panel's own start
  const send = (sources: readonly MediaSource[]) => {
    const media = keepOf(sources);
    if (media === last) return;
    last = media;
    post({ type: 'slp-panel-media', media });
  };
  send(useSound.getState().sources);
  return useSound.subscribe((s, p) => {
    if (s.sources !== p.sources) send(s.sources);
  });
}
