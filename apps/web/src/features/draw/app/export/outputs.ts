// The export window's outputs (openspec add-draw-app, « Exporter et envoyer »): what each one is made of — its size and
// the server's limit for its usage (`USAGE_LIMITS`, packages/shared/src/usage-limits.ts) — and how a kind of output is rendered. A `kind`
// has one render function: `still` (a WebP of the editor's handle) or, for an animated work (two frames or more),
// `animation` (an animated WebP at the output's size: its weight estimated when the window opens, the file made when
// it is sent). Downloads: PNG, WebP, SVG for a still work; for an animation (never an SVG) the animated WebP, the APNG,
// the GIF (dithered unless « Tramage » is off) and the current frame as a PNG or a WebP.
import { APNG_MAX_FRAMES } from '@slopesque/shared';
import { USAGE_LIMITS } from '@slopesque/shared/usage-limits';
import { EMOJI_NAME } from '@slopesque/shared/syntax';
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
  chat: { id: 'chat', kind: 'still', side: USAGE_LIMITS.chat.side, limit: USAGE_LIMITS.chat.maxBytes },
  sticker: { id: 'sticker', kind: 'still', side: USAGE_LIMITS.sticker.side, limit: USAGE_LIMITS.sticker.maxBytes },
  emoji: { id: 'emoji', kind: 'still', side: USAGE_LIMITS.emoji.side, limit: USAGE_LIMITS.emoji.maxBytes },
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
  if (!EMOJI_NAME.test(name)) return 'De 2 à 24 caractères : minuscules sans accent, chiffres et _.';
  if (taken.includes(name)) return `« ${name} » est déjà le nom d’un emoji du salon : choisis-en un autre.`;
  return '';
}

/** How a download is made: its progress (an animation's, from 0 to 1), the GIF's dithering. */
export interface DownloadOptions {
  dither: boolean;
  onProgress?: (done: number) => void;
}

/** A file to download: its label, its extension and how it is made (full size: « Libre » cropped to its content). */
export interface DownloadFormat {
  value: 'png' | 'webp' | 'svg' | 'animated' | 'apng' | 'gif';
  label: string;
  ext: string;
  /** Said under the formats when it is chosen. */
  note?: string;
  /** Why this work can't be had in this format (the choice is greyed with it), or null. */
  unavailable?(info: DrawInfo): string | null;
  /** Said with this word first (« SVG : … ») when its reason is under the formats. */
  saidAs?: string;
  /** It has the « Tramage » switch (the GIF). */
  dithers?: boolean;
  make(handle: DrawEditorHandle, o: DownloadOptions): Promise<Blob>;
}

/** The work as a still, full size: a still work's picture, or an animation's current frame. */
const full = (type: 'image/png' | 'image/webp') => (handle: DrawEditorHandle) =>
  handle.still({ maxSide: null, type, quality: 0.92, frame: null });

export const DOWNLOADS: readonly DownloadFormat[] = [
  { value: 'png', label: 'PNG', ext: 'png', make: full('image/png') },
  { value: 'webp', label: 'WebP', ext: 'webp', make: full('image/webp') },
  {
    value: 'svg',
    label: 'SVG',
    ext: 'svg',
    saidAs: 'SVG',
    unavailable: info => (info.svgBlockers.length > 0 ? info.svgBlockers.join(' · ') : null),
    make: async handle => {
      const svg = await handle.svg();
      if (svg === null) throw new Error('not vector only');
      return new Blob([svg], { type: 'image/svg+xml' });
    },
  },
];

/** An animation's downloads: the animated WebP (advised: light, its transparency whole), the APNG (lossless, heavier),
 *  the GIF (dithered by default), the current frame as a PNG or a WebP. */
export const animatedDownloads = (frame: number): readonly DownloadFormat[] => [
  {
    value: 'animated',
    label: 'WebP animé',
    ext: 'webp',
    note: 'WebP animé : léger, transparence entière. Certaines visionneuses n’en montrent que la première image : un navigateur le lit animé.',
    make: (handle, o) => handle.animation({ maxSide: null, as: 'webp', onProgress: o.onProgress }),
  },
  {
    value: 'apng',
    label: 'APNG',
    ext: 'png',
    note: 'APNG : PNG animé, sans perte, transparence entière ; plus lourd',
    // the server reads an APNG of this many pictures at most (one constant, shared): past it, the choice is blocked
    unavailable: info => (info.frames > APNG_MAX_FRAMES ? APNG_TOO_LONG : null),
    make: (handle, o) => handle.animation({ maxSide: null, as: 'apng', onProgress: o.onProgress }),
  },
  {
    value: 'gif',
    label: 'GIF',
    ext: 'gif',
    note: 'GIF : 256 couleurs, transparence d’un bit',
    dithers: true,
    make: (handle, o) => handle.animation({ maxSide: null, as: 'gif', dither: o.dither, onProgress: o.onProgress }),
  },
  { value: 'png', label: `PNG (image ${frame})`, ext: 'png', make: full('image/png') },
  { value: 'webp', label: `WebP (image ${frame})`, ext: 'webp', make: full('image/webp') },
];

/** Why the APNG is not offered for an animation of more than `APNG_MAX_FRAMES` pictures. */
export const APNG_TOO_LONG = `Plus de ${APNG_MAX_FRAMES} images : l’APNG n’est pas possible`;

/** The formats of an animation made frame by frame (a progress bar while they are made). */
export const ANIMATED_VALUES: readonly DownloadFormat['value'][] = ['animated', 'apng', 'gif'];

/** Said when an output's file could not be made. */
export const RENDER_FAILED = 'Le rendu a échoué.';

/** Why an animation has no SVG. */
export const ANIMATED_SVG = 'Une animation se télécharge en WebP animé, en APNG ou en GIF';
