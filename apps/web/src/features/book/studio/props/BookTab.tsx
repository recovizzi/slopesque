// The properties' Livre tab (openspec add-book-app, book-app « Structure du livre », « Polices du livre », « Calque
// texte riche et modèle « page texte » »; spec F-042b, F-067, F-069d, F-072, F-078): the book's title, author,
// language, margin profile (changing it offers to lay the main texts again at the new margins, never by itself), its
// binding (BindingSection), its text's font, size and colour by default, its imported fonts (their licence is the
// author's), its spine and endpapers.
import { makeFormat, slugFromTitle, TEXT_SWATCHES, type Book, type BookFormat } from '@slopesque/book';
import { useState } from 'react';
import {
  Button,
  cls,
  cssVars,
  Field,
  NumberStepper,
  Pressable,
  Segmented,
  Select,
  TextInput,
} from '../../../../design';
import { fitAllTextZones } from '../actions';
import type { BookAssets } from '../assets';
import { CoverProps } from '../cover/CoverProps';
import type { Live } from '../session/live';
import { useStudio } from '../session/state';
import { setBook } from '../session/structure';
import { BindingSection } from './BindingSection';
import { BookFacts } from './BookFacts';
import { FontField, FontImport } from './FontField';
import { LANGUAGES, MARGINS } from './words';

/** A text field written on leaving it (or Enter). */
function Written({
  label,
  value,
  onDone,
  max,
}: {
  label: string;
  value: string;
  onDone(v: string): void;
  max: number;
}) {
  const [text, setText] = useState(value);
  const [was, setWas] = useState(value);
  if (was !== value) {
    setWas(value);
    setText(value);
  }
  const done = () => (text.trim() && text.trim() !== value ? onDone(text.trim()) : setText(value));
  return (
    <Field label={label}>
      <TextInput
        value={text}
        maxLength={max}
        onChange={e => setText(e.target.value)}
        onBlur={done}
        onKeyDown={e => e.key === 'Enter' && done()}
      />
    </Field>
  );
}

export function BookTab(p: { live: Live; assets: BookAssets; say(m: string): void }) {
  const writable = useStudio(s => s.writable);
  const book = useStudio(s => s.book);
  // a book read only here: said, never a field that would seem to change it
  return writable ? <BookFields {...p} /> : <BookFacts book={book} />;
}

function BookFields({ live, assets, say }: { live: Live; assets: BookAssets; say(m: string): void }) {
  const book = useStudio(s => s.book);
  const coverColour = useStudio(s => s.slots.get(s.book.pages[0].id)?.page.draw.canvas.background ?? null);
  const [before, setBefore] = useState<BookFormat | null>(null);
  const set = (patch: Partial<Book>) => setBook(live, patch);
  const d = book.defaults;
  return (
    <div className="mph-book-tab">
      <Written
        label="Titre"
        value={book.title}
        max={120}
        onDone={title =>
          set({ title, slug: book.slug === slugFromTitle(book.title) ? slugFromTitle(title) : book.slug })
        }
      />
      <Written label="Auteur" value={book.author} max={120} onDone={author => set({ author })} />
      <Field label="Langue du livre">
        <Select options={LANGUAGES} value={book.language} onChange={v => set({ language: v === 'en' ? 'en' : 'fr' })} />
      </Field>
      <Field as="div" label="Marges">
        <Segmented
          label="Profil de marges"
          fill
          options={MARGINS}
          value={book.format.marginProfile}
          onChange={profile => {
            setBefore(b => b ?? book.format);
            set({ format: makeFormat(book.format.shape, profile) });
          }}
        />
      </Field>
      {before && before.marginProfile !== book.format.marginProfile && (
        <Button
          size="sm"
          variant="ghost"
          icon="pageText"
          onClick={async () => {
            const n = await fitAllTextZones(live, before);
            setBefore(null);
            say(n ? `${n} texte${n > 1 ? 's' : ''} ajusté${n > 1 ? 's' : ''} aux marges.` : 'Aucun texte à ajuster.');
          }}
        >
          Ajuster les textes aux marges…
        </Button>
      )}
      <BindingSection live={live} />
      <h3 className="mph-props-heading">Texte</h3>
      <div className="mph-props-row">
        <FontField book={book} onChange={fontFamily => set({ defaults: { ...d, fontFamily } })} />
        <Field as="div" label="Taille (pt)">
          <NumberStepper
            aria-label="Taille du texte en points"
            value={d.fontSizePt}
            min={6}
            max={96}
            onChange={v => set({ defaults: { ...d, fontSizePt: v } })}
          />
        </Field>
      </div>
      <div className="mph-swatches" role="group" aria-label="Couleur du texte">
        {TEXT_SWATCHES.map(c => (
          <Pressable
            key={c}
            className={cls('mph-swatch', d.textColor === c && 'is-on')}
            style={cssVars({ swatch: c })}
            aria-label={`Couleur du texte ${c}`}
            aria-pressed={d.textColor === c}
            onClick={() => set({ defaults: { ...d, textColor: c } })}
          />
        ))}
      </div>
      <FontImport book={book} assets={assets} onChange={customFonts => set({ customFonts })} say={say} />
      <CoverProps
        book={book}
        coverBackground={coverColour}
        onChange={patch => set(patch)}
        putImage={assets.put}
        assetUrl={assets.url}
      />
    </div>
  );
}
