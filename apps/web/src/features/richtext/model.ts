// The Texte riche app's pure parts (openspec: add-richtext-app): the draft (a document and the pictures it shows), a
// book's page text (its dialect, add-book-app), the counter (grey, orange from 9 000, red over 10 000), a media's
// sizes and alignments, what the chat's card shows (its first lines, its thumbnail), the edit's time left, a message's
// document read safely. Tested (model.test.ts).
import {
  checkDoc,
  docChars,
  docMedia,
  emptyBookDoc,
  emptyDoc,
  type BookDoc,
  RICH_DOC_LIMITS,
  type DocAlign,
  type DocMediaAttrs,
  type DocMediaKind,
  type DocMediaSize,
  type DocMessageData,
  type DocPicture,
  type DocVAlign,
  type RichDoc,
} from '@slopesque/shared';
import type { IconName } from '../../design';
import { OFFLINE } from '../../lib/text';

/** The app's id in the registry. */
export const APP = 'text';

/** What the app keeps: the document, and the pictures its media show (by `ref`: an image uploaded, a sticker). */
export interface Draft {
  doc: RichDoc;
  pictures: Record<string, DocPicture | null>;
}
export const emptyDraft = (): Draft => ({ doc: emptyDoc(), pictures: {} });

/** A book's page text as its host keeps it (add-book-app): the document, and the pictures it shows (by `ref`: the
 *  fingerprint of a file of the book, at the address its host gives). */
export interface BookDraft {
  doc: BookDoc;
  pictures: Record<string, DocPicture | null>;
}
export const emptyBookDraft = (): BookDraft => ({ doc: emptyBookDoc(), pictures: {} });

/** Nothing written: no title, no character, no media. */
export const isBlank = (d: Draft) => !d.doc.title.trim() && !docChars(d.doc) && !docMedia(d.doc).length;

/** A number as the French write it (« 10 000 »). */
const fmtCount = (n: number) => n.toLocaleString('fr-FR');

export type CounterTone = 'quiet' | 'warn' | 'over';
/** The counter: « 1 724 caractères » (grey), « 9 640 / 10 000 » from 9 000 (orange, with its meter), red over. */
export function counter(chars: number): { tone: CounterTone; text: string } {
  const max = RICH_DOC_LIMITS.chars;
  if (chars > max) return { tone: 'over', text: `${fmtCount(chars)} / ${fmtCount(max)}` };
  if (chars >= RICH_DOC_LIMITS.warn) return { tone: 'warn', text: `${fmtCount(chars)} / ${fmtCount(max)}` };
  return { tone: 'quiet', text: `${fmtCount(chars)} caractère${chars > 1 ? 's' : ''}` };
}

/** Why « Envoyer » is greyed when the document holds too many pictures. */
export const TOO_MANY_MEDIA = `${RICH_DOC_LIMITS.media} images au plus dans un document.`;
export const SENT = 'Document envoyé dans le chat. Modifiable pendant 15 minutes.';
export const SAVED = 'Document modifié.';

/** A media's quick sizes: an image or a GIF a third, two thirds or the whole width; a sticker the chat's two. */
export function sizeOptions(kind: DocMediaKind): { value: DocMediaSize; label: string; title: string }[] {
  if (kind === 'sticker')
    return [
      { value: 's', label: 'Petit', title: '96 px, comme dans le chat' },
      { value: 'l', label: 'Grand', title: '160 px, comme dans le chat' },
    ];
  return [
    { value: 's', label: 'Petite', title: 'Un tiers de la largeur' },
    { value: 'm', label: 'Moyenne', title: 'Deux tiers de la largeur' },
    { value: 'l', label: 'Pleine largeur', title: 'Toute la largeur du texte' },
  ];
}
/** The alignments of a paragraph, a table cell and a media: one list for the menus. */
export const ALIGNS: { value: DocAlign; icon: IconName; label: string }[] = [
  { value: 'left', icon: 'alignLeft', label: 'Aligner à gauche' },
  { value: 'center', icon: 'alignCenter', label: 'Centrer' },
  { value: 'right', icon: 'alignRight', label: 'Aligner à droite' },
];
/** The vertical alignments of a table cell. */
export const VALIGNS: readonly DocVAlign[] = ['top', 'middle', 'bottom'];
/** A media as it is inserted: an image or a GIF « Moyenne », a sticker « Petit », on the left. */
export const DEFAULT_SIZE: Record<DocMediaKind, DocMediaSize> = { image: 'm', gif: 'm', sticker: 's' };
/** A sticker's width (the chat's sizes). */
export const stickerPx = (size: DocMediaSize) => (size === 's' ? 96 : 160);
/** What a media is called (a button's label, a picture's alt). */
export const MEDIA_NAME: Record<DocMediaKind, string> = { image: 'Image', gif: 'GIF', sticker: 'Sticker' };
/** What a media gone shows. */
export const goneLabel = (kind: DocMediaKind) =>
  kind === 'sticker' ? 'Sticker plus disponible' : 'Image plus disponible';

/** A document's media as a picture: the one shown (`src`), the large one for the viewer (`large`), its size,
 *  whether it moves, whether a provider's GIF (`original`: its standard GIF). */
export interface MediaPicture {
  src: string;
  large: string;
  w: number;
  h: number;
  animated: boolean;
  provider: boolean;
  original: string | null;
}

/** A media's picture: a GIF by its provider's link, an image or a sticker by the document's `pictures` (null: none,
 *  or gone). The one place a media is resolved into its picture. */
export function mediaPicture(
  a: DocMediaAttrs,
  pictures: Readonly<Record<string, DocPicture | null>>,
): MediaPicture | null {
  if (a.kind === 'gif') {
    if (!a.gif) return null;
    const { url, w, h, original } = a.gif;
    return { src: url, large: url, w, h, animated: true, provider: true, original };
  }
  const p = a.ref ? pictures[a.ref] : null;
  if (!p) return null;
  return { src: p.src, large: p.full ?? p.src, w: p.w, h: p.h, animated: p.animated, provider: false, original: null };
}

/** The card's thumbnail: its first media's picture (null: none, or gone). `moving`: it may move, so shown still. */
export function thumbOf(d: Pick<DocMessageData, 'doc' | 'pictures'>): { src: string; moving: boolean } | null {
  const m = docMedia(d.doc)[0];
  const pic = m && mediaPicture(m, d.pictures);
  return pic ? { src: pic.src, moving: pic.animated } : null;
}

/** Whether two documents are the same one (an edit with nothing changed). */
export const sameDoc = (a: RichDoc, b: RichDoc) => JSON.stringify(a) === JSON.stringify(b);

/** What blocks a draft besides itself: an image uploading, the server, the title's rule (an editor's profile) and why
 *  a required one waits. */
export interface BlockContext {
  uploading: boolean;
  online: boolean;
  title: 'optional' | 'required';
  titleMissing: string;
}

/** Why the document can't be sent (or saved) now, or null: a required title missing (`titleMissing`), nothing
 *  written, an image still uploading, no server, or what the server would refuse (checkDoc: too long, too many
 *  images, a link refused…). */
export function blockReason(d: Draft, o: BlockContext): string | null {
  if (o.title === 'required' && !d.doc.title.trim()) return o.titleMissing;
  if (isBlank(d)) return 'Le document est vide.';
  if (o.uploading) return 'Une image est encore en cours d’envoi.';
  if (!o.online) return OFFLINE;
  return checkDoc(d.doc);
}
