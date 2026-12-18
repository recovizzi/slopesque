// The words of the Livre tab's language and margins, said once: the fields' options and the read-only facts' lines.
import type { Book, MarginProfile } from '@slopesque/book';

export const LANGUAGE_WORDS: Readonly<Record<Book['language'], string>> = { fr: 'Français', en: 'English' };
export const MARGIN_WORDS: Readonly<Record<MarginProfile, string>> = { screen: 'Écran', print: 'Impression' };

/** The language field's options. */
export const LANGUAGES = (Object.keys(LANGUAGE_WORDS) as Book['language'][]).map(value => ({
  value,
  label: LANGUAGE_WORDS[value],
}));

/** The margin profile field's options. */
export const MARGINS = (Object.keys(MARGIN_WORDS) as MarginProfile[]).map(value => ({
  value,
  label: MARGIN_WORDS[value],
}));
