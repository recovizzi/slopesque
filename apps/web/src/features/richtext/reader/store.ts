// The document's reader (openspec: add-richtext-app): one for the panel, shown by the shell over everything under its
// header (App mounts DocReaderHost next to the image viewer). « Lire en entier » opens a message's document (its room,
// its id: it follows the message live, closes when it is gone or the room changes); « Aperçu » opens the app's draft,
// with the app's action (« Envoyer dans le chat », « Enregistrer ») and why it can't be done now. It fades out
// (`leaving`), then is closed.
import { create } from 'zustand';
import type { Draft } from '../model';

/** The preview's main action: its label, why it is greyed (null: it can be done), what it does. */
export interface PreviewAction {
  label: string;
  reason: string | null;
  run: () => void;
}
export type ReaderTarget =
  { kind: 'read'; room: string; id: number } | { kind: 'preview'; draft: Draft; action: PreviewAction };

export const useDocReader = create<{ target: ReaderTarget | null; leaving: boolean }>(() => ({
  target: null,
  leaving: false,
}));

/** A message's document, read in full. */
export const openReader = (room: string, id: number) =>
  useDocReader.setState({ target: { kind: 'read', room, id }, leaving: false });
/** The app's draft, as the room will read it. */
export const openPreview = (draft: Draft, action: PreviewAction) =>
  useDocReader.setState({ target: { kind: 'preview', draft, action }, leaving: false });
/** It fades out (then closeReader). */
export const leaveReader = () => {
  if (useDocReader.getState().target) useDocReader.setState({ leaving: true });
};
export const closeReader = () => useDocReader.setState({ target: null, leaving: false });
