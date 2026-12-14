// What loads each personal app (openspec add-personal-apps, « Registre des applications »): its entry point — a dynamic
// import(): its own chunk, loaded on its first opening — and its housekeeping, a small chunk of its own run when the
// apps load, the app open or not (housekeep.ts, openspec add-draw-app). The catalogue (names, icons, colours: catalog.ts)
// is what the other features read; only the shell and the apps' store come here. Typed by AppId: an app of the
// catalogue without its loader does not compile.
import type { ComponentType } from 'react';
import type { AppId } from './catalog';

/** An app's entry point, as React.lazy takes it. */
export type AppModule = Promise<{ default: ComponentType }>;

/** What a housekeeping is given: the apps' scope (one server and account), and its app's dot on its bubble (shown
 *  when the app is open and not in front: store.ts `dot`). */
export interface HousekeepContext {
  scope: string;
  dot(on: boolean): void;
}

interface AppLoader {
  load: () => AppModule;
  /** Its housekeeping, run when the apps load (the panel opens, the account or the server changes), open or not:
   *  a dynamic import() of a small module, never its main chunk. Its failure is silent (logged), tried again next time. */
  housekeep?: (ctx: HousekeepContext) => Promise<void>;
}

const soon = () => import('./SoonApp').then(m => ({ default: m.SoonApp }));

const LOADERS: Record<AppId, AppLoader> = {
  poll: { load: () => import('../poll/PollApp').then(m => ({ default: m.PollApp })) },
  web: { load: () => import('../browser/BrowserApp').then(m => ({ default: m.BrowserApp })) },
  text: { load: () => import('../richtext/app/RichTextApp').then(m => ({ default: m.RichTextApp })) },
  draw: {
    load: () => import('../draw/app/DrawApp').then(m => ({ default: m.DrawApp })),
    housekeep: () => import('../draw/app/storage/housekeep').then(m => m.housekeep().then(() => undefined)),
  },
  decks: { load: () => import('../decks/DecksApp').then(m => ({ default: m.DecksApp })) },
  stickers: { load: () => import('../stickers/StickersApp').then(m => ({ default: m.StickersApp })) },
  proposals: { load: () => import('../proposals/ProposalsApp').then(m => ({ default: m.ProposalsApp })) },
  book: {
    load: () => import('../book/BookApp').then(m => ({ default: m.BookApp })),
    housekeep: ctx => import('../book/housekeep').then(m => m.housekeep(ctx)),
  },
  esn: { load: soon },
  lyrics: { load: soon },
};

/** How an app loads. */
export const loaderOf = (id: AppId): AppLoader => LOADERS[id];
