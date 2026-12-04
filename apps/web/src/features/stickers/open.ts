// Opening the Stickers et emoji app from elsewhere (openspec: add-stickers-app): « Gérer » in the chat's sticker panel
// or under the emoji window opens it on the right tab, its grid shown (no detail sheet left open): a request of the
// apps' API (features/apps/open.ts), the app setting its own memory as it takes it.
import { openApp } from '../apps/open';

export const APP = 'stickers';
export type LibraryTab = 'stickers' | 'emoji';
/** The tab to show, its grid. */
export interface LibraryRequest {
  tab: LibraryTab;
}
declare module '../apps/open' {
  interface AppRequests {
    stickers: LibraryRequest;
  }
}

/** The app opened, or shown, on `tab`. Called from a click. */
export const openLibrary = (tab: LibraryTab) => openApp(APP, { tab });
