// The document editor's entry (openspec add-proposals-app, design decision 1): a component its host mounts with its
// profile, its draft store and its main action; the host drives it by its handle. It brings Tiptap: only the hosts that
// mount it import this entry (the Texte riche app, the Propositions app), so the shell's chunk stays without it.
export { DocEditor } from './DocEditor';
export { LiveEditBanner } from '../LiveEditBanner';
export type { DocEditorProfile } from './profile';
export type { DocEditorHandle } from './types';
