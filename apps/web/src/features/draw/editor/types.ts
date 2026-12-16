// The editor's contract with its host (openspec add-draw-app, design.md § 4–5): what a host gives the editor — its
// profile, the document to edit and its blobs, callbacks, slots — and the handle it gets back to render the work. The
// personal app (features/draw/app/) is one host; an activity built on drawing will be another, with its own profile
// and its own submit button. The editor never imports its host, the panel's store or the network. A host that needs
// more (the book's page, openspec add-book-app design.md § 3) gives its marks, its section of a layer's « ⋯ », its
// fonts, the rich text's plug-in, its history and its pickers: each optional, absent the editor is the Dessin's
// (host.ts).
import type { ReactNode, Ref } from 'react';
import type { DrawDocument, EditorProfile, Id, OpResult, Rect, Snapshot } from '@slopesque/draw';
import type { GlassTone } from '../../../design';
import type { EngineKit } from './engine/types';
import type { DrawBlobs } from './engine/render-types';
import type { HostFont, HostHistory, InsertPlugin, PageMarks, RichPlugin } from './host';

export type { DrawBlobs, EngineKit };
export type * from './host';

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
  /** « Fermer » (top right); absent: no « Fermer » (the host closes the editor its own way). */
  onClose?(): void;
  /** Ctrl+S (Cmd+S) with the focus: the host saves now and says so (the browser's own « save the page » prevented);
   *  absent: the key is not the editor's. The editor itself never saves: its host does, as it likes. */
  onSaveShortcut?(): void;
  /** Top left: the work's name and state (the app: its project's name, « Enregistré » under it). Hidden in a narrow
   *  panel, unless it holds an element marked `data-urgent` (a save failure): then shown, to say that (see
   *  `.dw-title[data-urgent]`, which keeps only the state). A menu it opens may overflow it. */
  title?: ReactNode;
  /** Top left instead of `title`: the work's name as one control that opens its menu (the book: « Page 3 ▾ », a glass
   *  button). Shown as it is — the control is its own glass, no frame around it — and kept in a narrow panel, under the
   *  history's buttons, right of the tools. Absent: `title`. */
  titleMenu?: ReactNode;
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
  /** The kit to draw with (the drawing lab's: its caches read by the benchmark; the book's: one for its successive
   *  pages, its pictures decoded once); default: one of its own, closed with the editor. A kit given is its host's:
   *  the editor never closes it (`createFabric()` makes one, its renderer's `dispose()` closes it). */
  kit?: EngineKit;
  /** The host's guides (the page's trim, margins, bleed), painted over the layers and snapped to; never rendered. */
  marks?: PageMarks;
  /** The host's items added to the « ⋯ » of the chosen layers (`MenuItem`s, in their own section). */
  layerMenu?(ids: readonly Id[]): ReactNode;
  /** Each change of the chosen layers of the open level. */
  onSelection?(ids: readonly Id[]): void;
  /** The fonts the host brings (a book's own), offered after the bundled ones; their faces are the host's to declare
   *  in the page's fonts (FontFace). A new list asks for them again. */
  fonts?: readonly HostFont[];
  /** The rich text (the profile's `rich`): the host's box to write in, and the picture it makes of a rich layer. */
  rich?: RichPlugin;
  /** While the host gives it, Annuler, Rétablir and their keys are its (the rich text's history while it is written),
   *  not the drawing's. */
  history?: HostHistory;
  /** The pickers « Insérer » (the profile's `insert` tool) opens besides an image file; absent: the image only. */
  insert?: InsertPlugin;
}

/** How the host's operation is applied. */
export interface ApplyHow {
  blobs?: DrawBlobs;
  gesture?: string;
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
  /** The part of the board rendered (document px; absent: the whole canvas, « Libre » cropped to its content). */
  box?: Rect;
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
  /** The chosen layers of the open level. */
  selection(): Id[];
  /** These layers of the open level chosen (a host's list: a print alert's layers). */
  select(ids: readonly Id[]): void;
  /** An operation of the model on the open level (its document as the current frame shows it), as one step: a
   *  refusal says its notice; true when applied. `blobs`: the pictures its new assets show; `gesture`: changes with
   *  the same key make one step (a slider dragged, a value typed). */
  apply(op: (doc: DrawDocument) => DrawDocument | OpResult, o?: ApplyHow): boolean;
  /** The rich layer `id` of the open level written in (its « Texte » level opened, the layer chosen): a page's main
   *  text just made (« Page texte »). False when it cannot (not a rich layer, no rich text here, already writing). */
  write(id: Id): boolean;
}
