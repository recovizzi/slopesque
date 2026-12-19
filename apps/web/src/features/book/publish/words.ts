// What « Publier en ligne » says (openspec add-book-app, book-publish; spec F-145, F-145b, F-145d, F-145e, F-145j,
// F-148): the name's verdicts, the dates of the online copy, the progress of the upload, its failure. The server's own
// refusals are said as it gives them (BOOK_ERRORS of @slopesque/shared).
import type { BookNameReason } from '@slopesque/shared';
import type { PublishNameReason } from '@slopesque/book';
import { daysUntil } from '@slopesque/book';
import { shortDay } from '../dates';
import { formatBytesPair } from '../../../lib/bytes';

/** Why a name cannot be taken, as the field says it under the address. */
export const NAME_WORDS: Record<BookNameReason, string> = {
  short: 'Au moins 4 caractères : les noms plus courts ne se réservent pas.',
  long: '60 caractères au plus.',
  invalid: 'Des lettres ou des chiffres : au moins 4.',
  reserved: 'Ce nom est réservé.',
  taken: 'Déjà pris par un livre en ligne',
};
export const NAME_FREE = 'Libre';
export const NAME_CHECKING = 'Vérification…';

/** The model's verdict on a name (packages/book publish-name.ts) as the server words it. */
export const NAME_REASONS: Record<PublishNameReason, BookNameReason> = {
  empty: 'invalid',
  'too-short': 'short',
  'too-long': 'long',
  reserved: 'reserved',
};

/** Under the address, at the first publication (F-145j, F-164). */
export const PUBLIC_WORDS = 'Qui connaît l’adresse peut lire le livre.';
/** A failure on the way (F-145e): nothing changed online nor on the device. */
export const NO_ANSWER = 'Le serveur ne répond pas. Ton livre est intact ; réessaie plus tard.';
/** The book went online, but its record could not be written on this device: not a failure to publish again. */
export const ONLINE_NOT_RECORDED = 'Le livre est en ligne, mais son état n’a pas été enregistré sur cet appareil.';
/** « Prolonger », « Retirer… » done on the server, the record of the book on this device not written. */
export const LOCAL_NOT_RECORDED = 'C’est fait en ligne, mais l’état du livre n’a pas été enregistré sur cet appareil.';
/** A book withdrawn (« Retirer… », a project online deleted from the home): what Slopesque cannot take back. */
export const PREVIEWS_ELSEWHERE = 'Les aperçus déjà envoyés dans d’autres applications peuvent y rester.';
/** Under the progress (the mockup's line). */
export const KEEP_OPEN = 'Tu peux continuer à lire ; ne ferme pas le panneau.';
/** Said when the link was sent to the room's chat. */
export const SENT_TO_CHAT = 'Lien envoyé dans le chat';
/** Why « Envoyer le lien dans le chat » cannot be pressed: no room, no chat. */
export const NO_ROOM_TO_SHARE = 'Rejoins un salon pour y envoyer le lien.';
/** The publish button blocked while the name is not free. */
export const NAME_FIRST = 'Choisis d’abord un nom libre.';

const day = (ms: number) => shortDay(new Date(ms));

/** Whole days left, never more than a book stays online (`now` may be a minute old: 30 days, not 31). */
const left = (expiresAt: string, now: number, most: number) => Math.min(most, daysUntil(expiresAt, now));

/** « En ligne jusqu’au 9 janv. (encore 26 j) ». */
export const onlineUntil = (expiresAt: string, now: number, most: number) =>
  `En ligne jusqu’au ${day(Date.parse(expiresAt))} (encore ${left(expiresAt, now, most)} j)`;

/** « Hors ligne depuis le 3 déc. ». */
export const offlineSince = (expiresAt: string) => `Hors ligne depuis le ${day(Date.parse(expiresAt))}`;

/** « Le livre en ligne date du 10 déc. ; tu l’as modifié depuis… » (F-148). */
export const changedSince = (lastAt: string, days: number) =>
  `Le livre en ligne date du ${day(Date.parse(lastAt))} ; tu l’as modifié depuis. Republier remplace le livre à la même adresse et remet ${days} jours.`;

/** « Publié le 10 déc. · Prolonger remet 30 jours à partir d’aujourd’hui ». */
export const publishedOn = (lastAt: string, days: number) =>
  `Publié le ${day(Date.parse(lastAt))} · Prolonger remet ${days} jours à partir d’aujourd’hui`;

/** « 2 livres en ligne sur 5 ». */
export const booksOnline = (n: number, limit: number) => `${n} livre${n < 2 ? '' : 's'} en ligne sur ${limit}`;

/** « encore 12 j · jusqu’au 9 janv. » (a book of « Mes livres en ligne »). */
export const daysLeft = (expiresAt: number, now: number, most: number) =>
  `encore ${left(new Date(expiresAt).toISOString(), now, most)} j · jusqu’au ${day(expiresAt)}`;

/** « Préparation des pages (6/14)… ». */
export const preparing = (done: number, total: number) =>
  total ? `Préparation des pages (${done}/${total})…` : 'Préparation des pages…';

/** « Envoi (12 / 18 Mo)… ». */
export const sending = (sent: number, total: number) => `Envoi (${formatBytesPair(sent, total)})…`;

/** The QR code's copy and files (QrShare.tsx, qr-files.ts). */
export const QR_WORDS = {
  copied: 'QR code copié',
  noCopy: 'Ce navigateur ne sait pas copier une image : télécharge le QR code plutôt (« Télécharger le QR code »).',
  refused: 'Le navigateur a refusé la copie : télécharge le QR code plutôt (« Télécharger le QR code »).',
  notReady: 'Le QR code n’est pas encore prêt : réessaie dans un instant.',
  notSaved: 'Le QR code n’a pas pu être enregistré : réessaie.',
};
