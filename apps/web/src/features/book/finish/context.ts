// What every output of « Terminer » reads (openspec add-book-app, book-export, book-publish): the open book — its
// session (../session: the book as it is now, its work), its store, its render pipeline —, the context its files are
// made in, the file saved by the browser, the version kept after each output (F-122: « Publié le 14 déc. », « EPUB du
// 14 déc. »), and the way back to a page (the print report's alerts). Given by the window (Finish.tsx) to the outputs
// below it; nothing of the studio's (the outputs open on a session alone: their tests mount no studio).
import type { Book, VersionOrigin } from '@slopesque/book';
import { createContext, use } from 'react';
import type { OutputContext } from '../export';
import type { BookRenders } from '../render';
import type { BookStore } from '../storage';
import type { BookAssets } from '../session/assets';
import type { Session } from '../session/types';

export interface FinishContext {
  /** The open book's session (its state under `useStudio`, given by the window). */
  session: Session;
  /** The pages' thumbnails (the live preview's first look). */
  thumbs: ReadonlyMap<string, Blob>;
  store: BookStore;
  /** The book's sounds and pictures, as the studio holds them (the page-turn sound's choice listens to them). */
  assets: BookAssets;
  renders: BookRenders;
  /** Whether the book can be written here (its presentation, its versions). */
  writable: boolean;
  /** The context an output's files are made in (the pages written first: `ready`). */
  output(o: { progress?: OutputContext['progress']; signal?: AbortSignal }): OutputContext;
  /** The book's pending changes written: what an output makes is what is kept. */
  ready(): Promise<void>;
  /** A file saved by the browser (the window's hidden link). */
  save(file: { blob: Blob; name: string }): void;
  /** The book's skeleton changed without counting as an edit (its `updatedAt` kept: a published book stays « En
   *  ligne », not « modifié depuis »): its backup's date, its online copy. Its pending changes written first. */
  amend(patch: Partial<Pick<Book, 'backup' | 'publish'>>): Promise<void>;
  /** The book kept as a version after an output (nothing when it cannot be written here); a failure is said (a
   *  toast), never thrown: the output itself was made. */
  keepVersion(name: string, origin: VersionOrigin): Promise<void>;
  /** The window closed on a page, its layer chosen (the print report's alerts). */
  openPage(pageId: string, layerId: string | null): void;
}

export const Finishing = createContext<FinishContext | null>(null);

/** The outputs' context (inside « Terminer » only). */
export function useFinish(): FinishContext {
  const c = use(Finishing);
  if (!c) throw new Error('useFinish outside « Terminer »');
  return c;
}

/** « 14 déc. ». */
export const shortDay = (at: Date) => at.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

/** The name of the version an output keeps: « HTML du 14 déc. »; a publication « Publié le 14 déc. ». */
export const outputVersionName = (what: string, at: Date) => `${what} du ${shortDay(at)}`;
export const publishedVersionName = (at: Date) => `Publié le ${shortDay(at)}`;

/** Said when the version an output keeps could not be written. */
export const versionNotKept = (name: string) => `La version « ${name} » n’a pas pu être gardée.`;
