// The editor's contract with its host (openspec add-draw-app, design.md § 4–5): what a host gives the editor — its
// profile, the document to edit and its blobs, callbacks, slots — and the handle it gets back to render the work. The
// personal app (features/draw/app/) is one host; an activity built on drawing will be another, with its own profile
// and its own submit button. The editor never imports its host, the panel's store or the network.
import type { FabricKit } from './fabric';
import type { ReactNode, Ref } from 'react';
import type { BlobId, DrawDocument, EditorProfile, Id, Snapshot } from '@slopesque/draw';
import type { GlassTone } from '../../../design';

/** The bytes of a document's assets, by id (images, frames sources, mixed or pixelised layers). */
export type DrawBlobs = ReadonlyMap<BlobId, Blob>;

export interface DrawEditorProps {
  /** What this mounting allows: tools, limits, formats, animation, mixing, effects, imports, grid, help. */
  profile: EditorProfile;
  /** The document to edit (read once at mount: give the editor a `key` per project). */
  document: DrawDocument;
  /** Its blobs, and those of `past`. */
  blobs: DrawBlobs;
  /** The undo steps to start with, older first, each at its level (those the host kept with the work: Ctrl+Z undoes
   *  them); absent: none. Read once at mount, like the document. */
  past?: readonly Snapshot[];
  /** After each step (a finished gesture, an undo, a redo): the document, the undo steps the host may keep with it
   *  (older first: the newest `limits.keptHistory` of the past; never the redos), every blob they reference. */
  onChange(document: DrawDocument, blobs: DrawBlobs, past: readonly Snapshot[]): void;
  /** « Fermer » (top right). */
  onClose(): void;
  /** Ctrl+S (Cmd+S) with the focus: the host saves now and says so (the browser's own « save the page » prevented);
   *  absent: the key is not the editor's. The editor itself never saves: its host does, as it likes. */
  onSaveShortcut?(): void;
  /** Top left: the work's name and state (the app: its project's name, « Enregistré » under it). Hidden in a narrow
   *  panel, unless it holds an element marked `data-urgent` (a save failure): then shown, to say that (see
   *  `.dw-title[data-urgent]`, which keeps only the state). */
  title?: ReactNode;
  /** The round « envoyer » button of the host, bottom right (the app: its export window). */
  send?: ReactNode;
  /** The tone of the interface's glass (design/ `GlassTone`): `dark` (the default when absent) or `frost`. The root
   *  wears it (`data-glass`), and what opens out of it in <body> (menus, windows) takes it. */
  glass?: GlassTone;
  /** The theme button, left of « Aide », asks for the other tone. Absent: the host imposes the tone, no button. */
  onGlassChange?(tone: GlassTone): void;
  /** The layers panel folded on its title (« Calques 7/10 »; spec « Calques : replier le panneau »), read once at
   *  mount (the app: the device's). Absent: unfolded. */
  layersFolded?: boolean;
  /** Each fold or unfold of the layers panel, for the host to keep (absent: kept for this mounting only). */
  onLayersFoldedChange?(folded: boolean): void;
  /** The handle, to render the work. */
  handle?: Ref<DrawEditorHandle>;
  /** What the editor has to say outside its overlay (a file pasted or dropped refused, « 3 éléments ignorés »): the
   *  host says it (the app: a Toast). */
  onMessage?(message: EditorMessage): void;
  /** The Fabric kit to draw with (the drawing lab's: its caches read by the benchmark); default: one of its own.
   *  Its renderer is closed with the editor. */
  kit?: FabricKit;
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
  /** The current frame's number (1: the first; null: a still work) — « PNG (image 12) ». */
  frame: number | null;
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

/** The animated file: an animated WebP, an APNG, or a GIF dithered (Floyd–Steinberg) or not. */
export type AnimationFormat = { as: 'webp' } | { as: 'apng' } | { as: 'gif'; dither: boolean };

export type AnimationOptions = AnimationFormat & {
  maxSide: number | null;
  /** How much is done, from 0 to 1. */
  onProgress?(done: number): void;
};

export interface DrawEditorHandle {
  /** The document as it is now. */
  document(): DrawDocument;
  info(): DrawInfo;
  still(o: StillOptions): Promise<Blob>;
  /** An animated document's animation: an animated WebP (looping, transparency kept), an APNG (lossless, transparency
   *  whole) or a GIF (a common palette, 1-bit transparency, dithered or not); every frame of the timeline, its longest
   *  side at most `maxSide` — add-draw-app 4.10, 6.9. */
  animation(o: AnimationOptions): Promise<Blob>;
  /** The animated WebP's weight (bytes) at `maxSide`, estimated from a few frames. */
  animationWeight(o: { maxSide: number | null }): Promise<number>;
  /** The SVG text (fonts embedded), or null when the work is not vector only (`info().svgBlockers` says why). */
  svg(): Promise<string | null>;
}
