// The reader's words, in the book's language (F-009, F-161): a small typed dictionary, French and English, the same
// keys in both (the type says so). The studio itself stays in French; these are the words of the reader.

export type Lang = 'fr' | 'en';

const FR = {
  loading: 'Chargement du livre…',
  previous: 'Page précédente',
  next: 'Page suivante',
  cover: 'Couverture',
  backCover: 'Quatrième de couverture',
  pages: 'Pages {a}–{b} / {n}',
  page: 'Page {a} / {n}',
  zoomIn: 'Zoomer',
  zoomOut: 'Dézoomer',
  fullScreen: 'Plein écran',
  exitFullScreen: 'Quitter le plein écran',
  sound: 'Son',
  mute: 'Couper le son',
  unmute: 'Remettre le son',
  startSound: 'Lancer le son',
  volume: 'Volume',
  controls: 'Lecture',
  reader: 'Livre : {title}',
  by: '{title}, de {author}',
  noWebgl: 'La 3D n’est pas disponible ici : lecture en pages simples.',
  contextLost: 'L’affichage du livre s’est interrompu. Lecture en pages simples.',
  restoring: 'Le livre revient…',
  endpaper: 'Garde',
  share: 'Partager',
  shareBook: 'Partager ce livre',
  shareTargets: 'Partager avec',
  address: 'Adresse du livre',
  copyLink: 'Copier le lien',
  linkCopied: 'Lien copié',
  copyFailed: 'Copie impossible : l’adresse est sélectionnée, copiez-la.',
  shareOn: 'Partager sur {name}',
  sendBy: 'Envoyer par {name}',
  sms: 'SMS',
  email: 'E-mail',
  more: 'Plus…',
  moreApps: 'Partager avec une autre application',
  shareFailed: 'Le partage n’a pas abouti.',
  close: 'Fermer',
  shareMessage: '« {title} », un livre à feuilleter : {url}',
} as const;

export type Words = { readonly [K in keyof typeof FR]: string };

const EN: Words = {
  loading: 'Loading the book…',
  previous: 'Previous page',
  next: 'Next page',
  cover: 'Cover',
  backCover: 'Back cover',
  pages: 'Pages {a}–{b} / {n}',
  page: 'Page {a} / {n}',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fullScreen: 'Full screen',
  exitFullScreen: 'Exit full screen',
  sound: 'Sound',
  mute: 'Mute',
  unmute: 'Unmute',
  startSound: 'Play sound',
  volume: 'Volume',
  controls: 'Reading',
  reader: 'Book: {title}',
  by: '{title}, by {author}',
  noWebgl: '3D is not available here: reading in simple pages.',
  contextLost: 'The book’s display stopped. Reading in simple pages.',
  restoring: 'The book is coming back…',
  endpaper: 'Endpaper',
  share: 'Share',
  shareBook: 'Share this book',
  shareTargets: 'Share with',
  address: 'Book address',
  copyLink: 'Copy link',
  linkCopied: 'Link copied',
  copyFailed: 'Could not copy: the address is selected, copy it.',
  shareOn: 'Share on {name}',
  sendBy: 'Send by {name}',
  sms: 'Text message',
  email: 'Email',
  more: 'More…',
  moreApps: 'Share with another app',
  shareFailed: 'Sharing did not work.',
  close: 'Close',
  shareMessage: '“{title}”, a book to leaf through: {url}',
};

export const DICTIONARY: Readonly<Record<Lang, Words>> = { fr: FR, en: EN };

/** A word of the dictionary with its values put in (`{name}`). */
export function word(lang: Lang, key: keyof Words, values: Record<string, string | number> = {}): string {
  return DICTIONARY[lang][key].replace(/\{(\w+)\}/g, (all, name: string) =>
    name in values ? String(values[name]) : all,
  );
}

/** What the page indicator says for a spread's pages (null: an endpaper) or a closed cover. */
export function spreadLabel(
  lang: Lang,
  v: { closed: 'front' | 'back' | null; left: number | null; right: number | null },
  pages: number,
): string {
  if (v.closed === 'front') return word(lang, 'cover');
  if (v.closed === 'back') return word(lang, 'backCover');
  if (v.left !== null && v.right !== null) return word(lang, 'pages', { a: v.left, b: v.right, n: pages });
  return word(lang, 'page', { a: v.left ?? v.right ?? 0, n: pages });
}
