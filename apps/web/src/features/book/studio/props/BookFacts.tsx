// The Livre tab of a book read only here (openspec add-book-app, book-app « Atelier »: a book open in another panel is
// shown without being changed): what the tab would change, said — its title, author, language, margins, binding,
// text and imported fonts —, never a field that would seem to change it.
import type { Book } from '@slopesque/book';
import { List, ListRow } from '../../../../design';
import { FONTS } from '../../../draw/editor/fonts';
import { bindingLabel } from '../../home/BindingChoice';

const LANGUAGE_WORDS: Readonly<Record<Book['language'], string>> = { fr: 'Français', en: 'English' };
const MARGIN_WORDS: Readonly<Record<Book['format']['marginProfile'], string>> = {
  screen: 'Écran',
  print: 'Impression',
};

function fontName(book: Book): string {
  const f = book.defaults.fontFamily;
  return f.kind === 'book' ? f.family : (FONTS.find(x => x.key === f.key)?.label ?? f.key);
}

export function BookFacts({ book }: { book: Book }) {
  const facts: [string, string][] = [
    ['Titre', book.title],
    ['Auteur', book.author || '—'],
    ['Langue du livre', LANGUAGE_WORDS[book.language]],
    ['Marges', MARGIN_WORDS[book.format.marginProfile]],
    ['Reliure', bindingLabel(book.binding)],
    ['Texte', `${fontName(book)}, ${book.defaults.fontSizePt} pt`],
    ['Polices importées', book.customFonts.map(f => f.family).join(', ') || 'Aucune'],
  ];
  return (
    <List>
      {facts.map(([title, value]) => (
        <ListRow key={title} title={title} help={value} />
      ))}
    </List>
  );
}
