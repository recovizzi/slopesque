// The document's reader (openspec: add-richtext-app; add-proposals-app, design decision 2): one for the panel, shown by
// the shell over everything under its header (App mounts DocReaderHost next to the image viewer). It reads a document
// from a **source** — the chat (« Lire en entier » on a message's card), a proposal… —, each registered once by its
// feature (registerReaderSource) and opened by its key (openReader): the source resolves the key into its document,
// live, its head and its actions, and closes the reader when it is gone. « Aperçu » is a target of its own: an editor's
// draft, with its host's action (« Envoyer dans le chat », « Enregistrer ») and why it can't be done now. It fades out
// (`leaving`), then is closed.
import type { ReactNode } from 'react';
import { create } from 'zustand';
import type { Draft } from '../model';

/** The key of each source's documents, by source name: augmented by the module that registers it
 *  (`declare module '…/reader/store' { interface ReaderKeys { chat: ChatDocKey } }`). */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface to augment, empty here
export interface ReaderKeys {}
export type ReaderSourceName = keyof ReaderKeys & string;

/** A source of documents to read: the reader of what `key` names — usually its own component, which follows the
 *  document live and renders <ReaderFrame> (its document and pictures, its head, its actions), and closes the reader
 *  (closeReader, with a word) once the document is gone. `leaving`: fading out. */
export interface ReaderSource<K> {
  render(key: K, leaving: boolean): ReactNode;
}

/** The preview's main action: its label, why it is greyed (null: it can be done), what it does. */
export interface PreviewAction {
  label: string;
  reason: string | null;
  run: () => void;
}
export type ReadTarget = { kind: 'read'; source: ReaderSourceName; key: ReaderKeys[ReaderSourceName] };
export type ReaderTarget = ReadTarget | { kind: 'preview'; draft: Draft; action: PreviewAction; note: string };

export const useDocReader = create<{ target: ReaderTarget | null; leaving: boolean }>(() => ({
  target: null,
  leaving: false,
}));

const sources = new Map<string, ReaderSource<unknown>>();

/** A source the reader may open (its feature registers it once, when its module loads; again: replaced). */
export function registerReaderSource<S extends ReaderSourceName>(name: S, source: ReaderSource<ReaderKeys[S]>) {
  sources.set(name, source);
}
/** The reader of `target`, by its source (null: none registered under its name). */
export const renderRead = (target: ReadTarget, leaving: boolean): ReactNode =>
  sources.get(target.source)?.render(target.key, leaving) ?? null;

/** A document of `source`, read in full. */
export const openReader = <S extends ReaderSourceName>(source: S, key: ReaderKeys[S]) =>
  useDocReader.setState({ target: { kind: 'read', source, key }, leaving: false });
/** An editor's draft, as the room will read it: `note` after its badge (« Tel que le salon le lira · … »). */
export const openPreview = (draft: Draft, action: PreviewAction, note: string) =>
  useDocReader.setState({ target: { kind: 'preview', draft, action, note }, leaving: false });
/** It fades out (then closeReader). */
export const leaveReader = () => {
  if (useDocReader.getState().target) useDocReader.setState({ leaving: true });
};
export const closeReader = () => useDocReader.setState({ target: null, leaving: false });
