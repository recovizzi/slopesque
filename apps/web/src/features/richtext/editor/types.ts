// The document editor's contract with its host (openspec add-proposals-app, design decision 1; the drawing editor's
// precedent: draw/editor/types.ts): what a host gives the editor — its profile, where its draft lives, its main
// action, a banner — and the handle it gets back. The host does the sending (Texte riche: `doc:post`, `doc:edit`); the
// editor never imports its host (scripts/richtext-boundaries.mjs).
import type { ReactNode, Ref } from 'react';
import type { GlassTone } from '../../../design';
import type { Draft } from '../model';
import type { DocEditorProfile } from './profile';
import type { EditorRoom } from './room';

/** Where the host keeps the draft — the store given at mount is the one used (give the editor a `key` per draft) —:
 *  read then, kept a moment after each change, at once on `flush()`, `clear()` and when the editor goes. An app's
 *  memory fits (`appMemory`). */
export interface DraftStore<D = Draft> {
  get(): D;
  set(draft: D): void;
}

/** The host's main action (« Envoyer dans le chat », « Enregistrer »), greyed with its reason while it can't be done. */
export interface DocEditorAction {
  /** Something sent is edited: the profile's `actionEditing`, « Ton brouillon attend à côté », no « Effacer ». */
  editing: boolean;
  /** The host's own reason it can't be done (« Ce document est dans un autre salon. »), before the draft's; null: none. */
  block: string | null;
  /** Under way: the action and « Effacer » disabled. */
  busy: boolean;
  /** Does it (the draft: `handle.final()`); called only when nothing blocks it. */
  run(): void;
}

/** The editor's state now, for the host's banner. */
export interface DocEditorNow {
  /** The draft as it will be sent (its title trimmed). */
  draft: Draft;
  /** Why the main action can't be done (null: it can). */
  reason: string | null;
}

export interface DocEditorProps {
  /** What this mounting allows and says (its upload usage read once, at mount). */
  profile: DocEditorProfile;
  draft: DraftStore;
  /** The room the editor reads (editor/room.ts; the shell's: `useRoomForEditor`). */
  room: EditorRoom;
  action: DocEditorAction;
  /** Above the page (Texte riche: the banner of the document sent being edited), drawn with the editor's state. */
  banner?: (now: DocEditorNow) => ReactNode;
  /** The handle, to send the draft and drive the editor. */
  handle?: Ref<DocEditorHandle>;
  /** The tone of its interface (its bar and what it opens wear the glass: dark or frost — the device's, as Dessin's);
   *  absent: the plain bar. */
  glass?: GlassTone;
  /** The theme button's request for the other tone (absent: no button). */
  onGlassChange?(tone: GlassTone): void;
}

export interface DocEditorHandle {
  /** The draft as it will be sent: its title trimmed. */
  final(): Draft;
  /** Why the main action can't be done now — the host's `block`, then the draft (empty, the profile's title rule, an
   *  image uploading, no server, what the server would refuse) —; null: it can. */
  reason(): string | null;
  /** Everything cleared: an empty document, kept at once. */
  clear(): void;
  /** The draft not yet kept (its keeping waits a moment after each change): kept now. */
  flush(): void;
  /** Nothing written: no title, no character, no media. */
  isBlank(): boolean;
}
