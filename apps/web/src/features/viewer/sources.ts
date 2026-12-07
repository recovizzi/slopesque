// The image viewer's sources (openspec: add-image-viewer; add-proposals-app, « Lire une proposition »): what a picture
// shown in the viewer belongs to — a message of the chat (its own picture, its link preview's, a picture of its
// document: chat-source.tsx), a proposition's document… —, each registered once by its feature
// (registerViewerSource) and opened by its key (openViewer), in the room I'm in. A source resolves its key into the
// picture, live, and what goes with it (its author and time, a text, the chat's reply bar, Dessin's return path),
// rendered in ViewerFrame; the frame closes the viewer once the picture is gone or the room changed. The target is
// this file's own store (one viewer for the panel: ImageViewer, mounted by the shell, names no source).
import type { ReactNode } from 'react';
import { create } from 'zustand';
import { useStore } from '../../app/store';

/** The key of each source's pictures, by source name: augmented by the module that registers it
 *  (`declare module '…/viewer/sources' { interface ViewerKeys { chat: ChatPictureKey } }`). */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface to augment, empty here
export interface ViewerKeys {}
export type ViewerSourceName = keyof ViewerKeys & string;

/** Where the viewer shows a picture: the room it was opened in, and whether it is fading out. */
export interface ViewerPlace {
  room: string;
  leaving: boolean;
}
/** The picture the viewer shows: its room, its source and the source's key of it; `leaving` while it fades out. */
export type ViewerTarget = {
  [S in ViewerSourceName]: ViewerPlace & { source: S; key: ViewerKeys[S] };
}[ViewerSourceName];

/** A source of pictures: the viewer of what `key` names — its own component, which follows the picture live and
 *  renders <ViewerFrame> (the picture, null once gone; its author, its time, its text; its own windows). */
export interface ViewerSource<K> {
  render(key: K, place: ViewerPlace): ReactNode;
}

/** The picture the viewer shows (null: closed). */
export const useViewer = create<{ target: ViewerTarget | null }>(() => ({ target: null }));

const sources = new Map<string, ViewerSource<unknown>>();

/** A source the viewer may open (its feature registers it once, when its module loads; again: replaced). */
export function registerViewerSource<S extends ViewerSourceName>(name: S, source: ViewerSource<ViewerKeys[S]>) {
  sources.set(name, source);
}
/** The viewer of `target`, by its source (null: none registered under its name). */
export const renderViewed = (target: ViewerTarget): ReactNode =>
  sources.get(target.source)?.render(target.key, { room: target.room, leaving: target.leaving }) ?? null;

/** A picture of `source`, in the viewer: in the room I'm in (none: nothing opens). */
export function openViewer<S extends ViewerSourceName>(source: S, key: ViewerKeys[S]) {
  const room = useStore.getState().room?.room.key;
  if (room) useViewer.setState({ target: { room, source, key, leaving: false } as ViewerTarget });
}
/** It fades out (then closeViewer). */
export function leaveViewer() {
  const v = useViewer.getState().target;
  if (v && !v.leaving) useViewer.setState({ target: { ...v, leaving: true } });
}
export const closeViewer = () => useViewer.setState({ target: null });
