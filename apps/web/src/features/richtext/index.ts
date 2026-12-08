// The Texte riche's light entry (openspec add-richtext-app, add-proposals-app): what the chat, the Propositions and the
// shell use — the document's model and its draft check, the document rendered (card, view), the reader and its sources,
// a document's picture for the image viewer, « Modifier » on a document sent. The editor, which brings Tiptap, is the
// other entry (richtext/editor): only the hosts that mount it import it, and its chunk stays out of the shell's. The
// app itself is loaded lazily by the apps' registry. scripts/richtext-boundaries.mjs checks that no one reaches inside.
export { openDocEdit } from './app/open';
export { isDraft, isRichDoc } from './draft-check';
export { APP, emptyDraft, minutesLeft, sameDoc, type Draft } from './model';
export { DocReaderHost } from './reader/DocReader';
export { ReaderFrame } from './reader/ReaderFrame';
export {
  closeReader,
  leaveReader,
  openReader,
  registerReaderSource,
  type ReaderKeys,
  type ReaderSource,
} from './reader/store';
export { sendDoc } from './send';
export { useRoomForEditor } from './room-source';
export { useDocContext } from './useDocContext';
export { DocCardView } from './view/DocCardView';
export type { DocContext } from './view/DocInline';
export { docMediaPicture } from './viewer-picture';
