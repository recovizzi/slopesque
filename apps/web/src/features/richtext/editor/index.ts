// The document editor's entry (openspec add-proposals-app, design decision 1; add-book-app): a component its host mounts
// with its profile, its draft store and its main action — or the writing box without its page (DocBox: a book's text,
// its tools in the host's container); the host drives it by its handle. It brings Tiptap: only the hosts that
// mount it import this entry (the Texte riche app, the Propositions app), so the shell's chunk stays without it.
export { DocBox, type DocBoxHandle, type DocBoxProps } from './DocBox';
export { DocEditor } from './DocEditor';
export { LiveEditBanner } from '../LiveEditBanner';
export {
  BOOK_PARTS,
  CHAT_PARTS,
  type DocDialect,
  type DocEditorProfile,
  type DocParts,
  type DocProfile,
} from './profile';
export type { DialectDraft } from './codec';
export type { EditorRoom } from './room';
export type { StartStyle } from './fit-size';
export type { ToolsExtras } from './Tools';
export type { DocEditorHandle, DraftStore } from './types';
