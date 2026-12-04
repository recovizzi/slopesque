// The editor's contract with its host (openspec add-draw-app, design.md § 4–5): what a host gives the editor — its
// profile, the document to edit and its blobs, callbacks, slots — and the handle it gets back to render the work. The
// personal app (features/draw/app/) is one host; an activity built on drawing will be another, with its own profile
// and its own submit button. The editor never imports its host, the panel's store or the network.
import type { ReactNode, Ref } from 'react';
import type { BlobId, DrawDocument, EditorProfile, Id } from '@slopesque/draw';

/** The bytes of a document's assets, by id (images, frames sources, mixed or pixelised layers). */
export type DrawBlobs = ReadonlyMap<BlobId, Blob>;

export interface DrawEditorProps {
  /** What this mounting allows: tools, limits, formats, animation, mixing, effects, imports, grid, help. */
  profile: EditorProfile;
  /** The document to edit (read once at mount: give the editor a `key` per project). */
  document: DrawDocument;
  blobs: DrawBlobs;
  /** After each step (a finished gesture, an undo, a redo): the document and every blob it references. */
  onChange(document: DrawDocument, blobs: DrawBlobs): void;
  /** « Fermer » (top right). */
  onClose(): void;
  /** « Enregistrer » (top right); absent: no button. */
  onSave?(): void;
  /** Top left: the work's name and state (the app: its project's name, « Enregistré »). */
  title?: ReactNode;
  /** The round « envoyer » button of the host, bottom right (the app: its export window). */
  send?: ReactNode;
  /** The handle, to render the work. */
  handle?: Ref<DrawEditorHandle>;
  /** What the editor has to say outside its overlay (a file pasted or dropped refused, « 3 éléments ignorés »): the
   *  host says it (the app: a Toast). */
  onMessage?(message: EditorMessage): void;
}

/** A word for the person: an error (a file refused) or a note. */
export interface EditorMessage {
  text: string;
  error: boolean;
}

export interface DrawInfo {
  vectorOnly: boolean;
  /** Why an SVG can't be made (French labels; empty when it can). */
  svgBlockers: string[];
  frames: number;
  /** The still's size: the board's, « Libre » cropped to its content (texts measured with their fonts). */
  width: number;
  height: number;
  layers: number;
}

export interface StillOptions {
  /** The longest side of the image (px); the canvas's own size when larger or null. */
  maxSide: number | null;
  type: 'image/png' | 'image/webp';
  quality: number;
  /** The frame to render in an animated document (null: the current one). */
  frame: Id | null;
}

export interface AnimationOptions {
  maxSide: number | null;
  as: 'webp' | 'gif';
  onProgress?(done: number): void;
}

export interface DrawEditorHandle {
  /** The document as it is now. */
  document(): DrawDocument;
  info(): DrawInfo;
  still(o: StillOptions): Promise<Blob>;
  /** M4: an animated document's animation. */
  animation(o: AnimationOptions): Promise<Blob>;
  /** The SVG text (fonts embedded), or null when the work is not vector only (`info().svgBlockers` says why). */
  svg(): Promise<string | null>;
}
