// What a host may add to the editor (openspec add-book-app design.md § 3, spec draw-app « Repères de l'hôte »,
// « Calque texte riche », « Insérer »): its marks, its fonts, its section of a layer's « ⋯ », the rich text's plug-in,
// its own history and the pickers « Insérer » opens. Each is optional: absent, the editor is exactly the Dessin's. The
// store keeps them as the host gives them (`EditorState.host`), the parts read them there.
import type { ComponentType, ReactNode } from 'react';
import type { Asset, BlobId, Id, Rect, RichLayer, RichPatch, RunStyle } from '@slopesque/draw';
import type { DrawBlobs } from './engine/render-types';

/** A font the host brings (a book's imported font), by its family: a text written in it is `book:<family>`. */
export interface HostFont {
  family: string;
}

/** A guide line: vertical at x = `at` (axis `x`), horizontal at y = `at` (axis `y`), in document px. */
export interface MarkLine {
  axis: 'x' | 'y';
  at: number;
  kind: 'trim' | 'safe' | 'fold' | 'hinge';
}

/** A zone the host shows (veiled): the bleed, the gutter, a cover's wrap or hinge. */
export interface MarkZone {
  rect: Rect;
  kind: 'bleed' | 'gutter' | 'wrap' | 'hinge';
}

/** The host's guides: painted over the layers in the theme's colours (`shown`), snapped to (`snap`), never
 *  rendered. */
export interface PageMarks {
  lines: readonly MarkLine[];
  zones: readonly MarkZone[];
  shown: boolean;
  snap: boolean;
}

/** What the host's box gets: the layer as the level opened, the view's zoom, where its tools and its note go; it says
 *  each change of the text (with the blobs of the pictures it brings), and asks to close (its own Escape). */
export interface RichBoxProps {
  layer: RichLayer;
  zoom: number;
  /** The container of its tools, in the place of the editor's tool column (null until mounted). */
  toolbar: HTMLElement | null;
  /** The container of what it says of its text (its fitting: « Taille réduite… », « Accepter la taille réduite »),
   *  under the box, wider than a narrow box, inside the view (null until mounted). */
  note: HTMLElement | null;
  onChange(patch: RichPatch, blobs?: DrawBlobs): void;
  close(): void;
}

/** The picture of a rich layer, made by its host; with the fitting's scale it was made at, when the host measured
 *  it (a box resized at rest: the layer's `fit.scale` laid with the picture). */
export interface RichPicture {
  id: BlobId;
  blob: Blob;
  asset: Asset;
  scale?: number;
}

/** The rich text's plug-in: the box written in (the book: the rich text's `DocBox`), the name of its level, the picture
 *  of a layer at rest and what it is made from (its key: another key, made again), and the style of a run that says
 *  none (the document's own: a text made plain takes it). The text's points in document px are the profile's
 *  (`text.pxPerPt`). */
export interface RichPlugin {
  Box: ComponentType<RichBoxProps>;
  /** The level the text is in, in the trail (« ‹ Page 3 › Texte »). */
  pageName: string;
  picture(layer: RichLayer, blobs: DrawBlobs): Promise<RichPicture>;
  key(layer: RichLayer): string;
  base?: RunStyle;
  /** How tall n lines of its text are, in font sizes (a point text made rich gets a box that holds them). */
  room?(lines: number): number;
}

/** The host's history (the rich text's, while it is written): Annuler and Rétablir, and whether each can. `can()` is
 *  read whenever the editor's state changes, not watched: a change of its answer comes with a change the editor sees
 *  (the rich box's `onChange` writes the layer), or the host gives a new `history`. */
export interface HostHistory {
  undo(): void;
  redo(): void;
  can(): { undo: boolean; redo: boolean };
}

/** What « Insérer » offers besides an image file, by the host's pickers. */
export type InsertKind = 'sticker' | 'emoji';

/** The host's window to pick a `kind`, next to the button that asked: it gives the picture picked (its file; null:
 *  the one picked can't be read, which the editor says), or closes. */
export interface InsertPickerProps {
  kind: InsertKind;
  anchor: HTMLElement;
  onPick(picture: Blob | null): void;
  onClose(): void;
}

/** The pickers « Insérer » opens (the profile's `insert` tool, the Dessin's and a book page's): the kinds offered, in
 *  order, and the host's window; without them it offers an image file only. */
export interface InsertPlugin {
  kinds: readonly InsertKind[];
  Picker: ComponentType<InsertPickerProps>;
}

/** The host's parts, as the editor keeps them. */
export interface EditorHost {
  marks: PageMarks | null;
  fonts: readonly HostFont[];
  layerMenu: ((ids: readonly Id[]) => ReactNode) | null;
  rich: RichPlugin | null;
  history: HostHistory | null;
  insert: InsertPlugin | null;
}

/** No host part: the Dessin's editor. */
export const NO_HOST: EditorHost = {
  marks: null,
  fonts: [],
  layerMenu: null,
  rich: null,
  history: null,
  insert: null,
};
