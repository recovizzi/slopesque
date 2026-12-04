// The export window's outputs (openspec add-draw-app, « Exporter et envoyer »): what each one is made of — its size and
// the server's limit for its usage (apps/server/src/media/formats.ts) — and how a kind of output is rendered. A `kind`
// has one render function: `still` (a WebP of the editor's handle) or, for an animated work (two frames or more),
// `animation` (an animated WebP at the output's size: its weight estimated when the window opens, the file made when
// it is sent). Downloads: PNG, WebP, SVG for a still work; animated WebP, GIF and the current frame's PNG for an
// animation (never an SVG).
import { NAME } from '../../../../lib/emoji';
import type { DrawEditorHandle, DrawInfo } from '../../editor';

export type OutputKind = 'still' | 'animation';
export type OutputId = 'chat' | 'sticker' | 'emoji';

export interface OutputSpec {
  id: OutputId;
  kind: OutputKind;
  /** The longest side (px) the server keeps for this usage. */
  side: number;
  /** The weight (bytes) it aims at: past it, the server lightens the picture. */
  limit: number;
}

export const OUTPUTS: Readonly<Record<OutputId, OutputSpec>> = {
  chat: { id: 'chat', kind: 'still', side: 800, limit: 150_000 },
  sticker: { id: 'sticker', kind: 'still', side: 320, limit: 90_000 },
  emoji: { id: 'emoji', kind: 'still', side: 128, limit: 24_000 },
};

const QUALITY = 0.85;

export const RENDERERS: Record<OutputKind, (handle: DrawEditorHandle, spec: OutputSpec) => Promise<Blob>> = {
  still: (handle, spec) => handle.still({ maxSide: spec.side, type: 'image/webp', quality: QUALITY, frame: null }),
  animation: (handle, spec) => handle.animation({ maxSide: spec.side, as: 'webp' }),
};

/** An animated work (two frames or more) goes out animated. */
export const isAnimation = (info: DrawInfo) => info.frames > 1;

/** The kind of an output for this work. */
export const kindOf = (spec: OutputSpec, info: DrawInfo): OutputKind => (isAnimation(info) ? 'animation' : spec.kind);

/** « 6 o » under a thousand bytes, « 8,7 Ko » under 10 Ko, « 54 Ko » above, « 1,2 Mo » from a million bytes (the server's limits are decimal). */
export function kilo(bytes: number): string {
  if (bytes < 1000) return `${bytes} o`;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
  const k = bytes / 1000;
  return `${k.toLocaleString('fr-FR', { maximumFractionDigits: k < 10 ? 1 : 0 })} Ko`;
}

/** The picture as a file named after the project. */
export const asFile = (blob: Blob, name: string) => new File([blob], name, { type: blob.type });

/** What is wrong with an emoji's name, or '' (the server's rule `[a-z0-9_]{2,24}`, free in the room). */
export function emojiNameProblem(name: string, taken: readonly string[]): string {
  if (!NAME.test(name)) return 'De 2 à 24 caractères : minuscules sans accent, chiffres et _.';
  if (taken.includes(name)) return `« ${name} » est déjà le nom d’un emoji du salon : choisis-en un autre.`;
  return '';
}

/** A file to download: its label, its extension and how it is made (full size: « Libre » cropped to its content;
 *  `onProgress`: an animation's, from 0 to 1). */
export interface DownloadFormat {
  value: 'png' | 'webp' | 'svg' | 'animated' | 'gif';
  label: string;
  ext: string;
  /** Said under the formats when it is chosen. */
  note?: string;
  make(handle: DrawEditorHandle, onProgress?: (done: number) => void): Promise<Blob>;
}

const full = (type: 'image/png' | 'image/webp') => (handle: DrawEditorHandle) =>
  handle.still({ maxSide: null, type, quality: 0.92, frame: null });

export const DOWNLOADS: readonly DownloadFormat[] = [
  { value: 'png', label: 'PNG', ext: 'png', make: full('image/png') },
  { value: 'webp', label: 'WebP', ext: 'webp', make: full('image/webp') },
  {
    value: 'svg',
    label: 'SVG',
    ext: 'svg',
    make: async handle => {
      const svg = await handle.svg();
      if (svg === null) throw new Error('not vector only');
      return new Blob([svg], { type: 'image/svg+xml' });
    },
  },
];

/** An animation's downloads: the animated WebP (advised: light, its transparency whole), the GIF, the current frame. */
export const animatedDownloads = (frame: number): readonly DownloadFormat[] => [
  {
    value: 'animated',
    label: 'WebP animé',
    ext: 'webp',
    make: (handle, onProgress) => handle.animation({ maxSide: null, as: 'webp', onProgress }),
  },
  {
    value: 'gif',
    label: 'GIF',
    ext: 'gif',
    note: 'GIF : 256 couleurs, transparence d’un bit',
    make: (handle, onProgress) => handle.animation({ maxSide: null, as: 'gif', onProgress }),
  },
  { value: 'png', label: `PNG (image ${frame})`, ext: 'png', make: full('image/png') },
];

/** Why an animation has no SVG. */
export const ANIMATED_SVG = 'Une animation se télécharge en WebP ou en GIF';
