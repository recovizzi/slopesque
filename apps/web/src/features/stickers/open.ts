// Opening the Stickers et emoji app from elsewhere (openspec: add-stickers-app): « Gérer » in the chat's sticker panel
// or under the emoji window opens it on the right tab, its grid shown (no detail sheet left open).
import { appMemory } from '../apps/api';
import { useApps } from '../apps/store';

export const APP = 'stickers';
export type LibraryTab = 'stickers' | 'emoji';

/** The app opened, or shown, on `tab`. Called from a click. */
export function openLibrary(tab: LibraryTab) {
  appMemory<LibraryTab>(APP, 'tab', 'stickers').set(tab);
  appMemory<string | null>(APP, 'detail', null).set(null);
  useApps.getState().launch(APP);
}
