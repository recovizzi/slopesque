// The Texte riche app's pure parts (openspec: add-richtext-app): the draft (a document and the pictures it shows), the
// counter (grey, orange from 9 000, red over 10 000), a media's sizes and alignments, what the chat's card shows (its
// first lines, its thumbnail), the edit's time left, a message's document read safely. Tested (model.test.ts).
import {
  checkDoc,
  docChars,
  docMedia,
  emptyDoc,
  RICH_DOC_LIMITS,
  type DocRootBlock,
  type DocMediaAlign,
  type DocMediaKind,
  type DocMediaSize,
  type DocMessageData,
  type DocPicture,
  type MessageView,
  type RichDoc,
} from '@slopesque/shared';
import type { IconName } from '../../design';

/** The app's id in the registry. */
export const APP = 'text';

/** What the app keeps: the document, and the pictures its media show (by `ref`: an image uploaded, a sticker). */
export interface Draft {
  doc: RichDoc;
  pictures: Record<string, DocPicture | null>;
}
export const emptyDraft = (): Draft => ({ doc: emptyDoc(), pictures: {} });

/** Nothing written: no title, no character, no media. */
export const isBlank = (d: Draft) => !d.doc.title.trim() && !docChars(d.doc) && !docMedia(d.doc).length;

/** A number as the French write it (« 10 000 »). */
export const fmtCount = (n: number) => n.toLocaleString('fr-FR');

export type CounterTone = 'quiet' | 'warn' | 'over';
/** The counter: « 1 724 caractères » (grey), « 9 640 / 10 000 » from 9 000 (orange, with its meter), red over. */
export function counter(chars: number): { tone: CounterTone; text: string } {
  const max = RICH_DOC_LIMITS.chars;
  if (chars > max) return { tone: 'over', text: `${fmtCount(chars)} / ${fmtCount(max)}` };
  if (chars >= RICH_DOC_LIMITS.warn) return { tone: 'warn', text: `${fmtCount(chars)} / ${fmtCount(max)}` };
  return { tone: 'quiet', text: `${fmtCount(chars)} caractère${chars > 1 ? 's' : ''}` };
}
/** Why « Envoyer » is greyed when the text is too long. */
export const OVER_LIMIT = `Le texte dépasse ${fmtCount(RICH_DOC_LIMITS.chars)} caractères : raccourcis-le pour l'envoyer.`;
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
export const ALIGNS: { value: DocMediaAlign; icon: IconName; label: string }[] = [
  { value: 'left', icon: 'alignLeft', label: 'Aligner à gauche' },
  { value: 'center', icon: 'alignCenter', label: 'Centrer' },
  { value: 'right', icon: 'alignRight', label: 'Aligner à droite' },
];
/** A media as it is inserted: an image or a GIF « Moyenne », a sticker « Petit », on the left. */
export const DEFAULT_SIZE: Record<DocMediaKind, DocMediaSize> = { image: 'm', gif: 'm', sticker: 's' };
/** A sticker's width (the chat's sizes). */
export const stickerPx = (size: DocMediaSize) => (size === 's' ? 96 : 160);
/** What a media is called (a button's label, a picture's alt). */
export const MEDIA_NAME: Record<DocMediaKind, string> = { image: 'Image', gif: 'GIF', sticker: 'Sticker' };
/** What a media gone shows. */
export const goneLabel = (kind: DocMediaKind) =>
  kind === 'sticker' ? 'Sticker plus disponible' : 'Image plus disponible';

/** A message's document, read safely (null: not a document, or not one this panel can read). */
export function docDataOf(m: Pick<MessageView, 'kind' | 'data'>): DocMessageData | null {
  if (m.kind !== 'doc' || !m.data) return null;
  const d = m.data as Partial<DocMessageData>;
  if (!d.doc || d.doc.v !== 1 || !Array.isArray(d.doc.content)) return null;
  return { doc: d.doc, pictures: d.pictures ?? {}, mentions: d.mentions, participants: d.participants };
}

/** The card's first lines: the first blocks holding text — a table too, its real beginning (no media, no separator),
 *  `max` at most. */
export function cardBlocks(doc: RichDoc, max = 4): DocRootBlock[] {
  const out: DocRootBlock[] = [];
  for (const b of doc.content) {
    if (out.length >= max) break;
    if (b.type !== 'media' && b.type !== 'horizontalRule') out.push(b);
  }
  return out;
}

/** The card's thumbnail: its first media's picture (null: none, or gone). `still`: shown still (it may move). */
export function thumbOf(d: Pick<DocMessageData, 'doc' | 'pictures'>): { src: string; moving: boolean } | null {
  const m = docMedia(d.doc)[0];
  if (!m) return null;
  if (m.kind === 'gif') return m.gif ? { src: m.gif.url, moving: true } : null;
  const p = m.ref ? d.pictures[m.ref] : null;
  return p ? { src: p.src, moving: p.animated } : null;
}

/** Whole minutes left until `until` (ms), at least 1 while some time is left; 0 once over. */
export const minutesLeft = (until: number, now: number) => (until <= now ? 0 : Math.ceil((until - now) / 60_000));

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
  if (!o.online) return 'Pas de connexion au serveur.';
  return checkDoc(d.doc);
}
