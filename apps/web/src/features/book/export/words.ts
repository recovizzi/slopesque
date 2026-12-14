// What the EPUB output says of the reading apps (spec F-182, T-254): the three that read a fixed layout, and the way to
// Kindle, which does not (no file of its own is made).
export const EPUB_READERS = ['Apple Books', 'Kobo', 'Google Play Livres'] as const;

export const EPUB_WORDS = {
  readers: `Se lit dans ${EPUB_READERS.join(', ').replace(/, ([^,]+)$/, ' et $1')}.`,
  kindle: 'Kindle ne lit pas ce format : utilise le PDF écran.',
  kindleHelp:
    "Pour un Kindle : télécharge le PDF écran, puis ouvre-le dans Kindle Create, l'application gratuite d'Amazon, qui en fait un livre Kindle.",
} as const;
