// The properties' Livre tab (openspec add-book-app, book-app « Structure du livre », « Polices du livre », « Calque
// texte riche et modèle « page texte » »; spec F-042b, F-067, F-069d, F-072, F-078): the book's title, author,
// language, margin profile (changing it offers to lay the main texts again at the new margins, never by itself), its
// binding (BindingSection), its text's font, size and colour by default, its imported fonts (their licence is the
// author's), its spine and endpapers.
import { makeFormat, NAME_MAX, retitle, TEXT_SWATCHES, type Book, type BookFormat } from '@slopesque/book';
import { useState } from 'react';
import { Button, Field, InlineEdit, NumberStepper, Segmented, Select, Swatches } from '../../../../design';
import { fitAllTextZones } from '../actions';
import type { BookAssets } from '../../session/assets';
import { CoverProps } from '../cover/CoverProps';
import type { Live } from '../../session/live';
import { useStudio } from '../../session/state';
import { setBook } from '../../session/structure';
import { BindingSection } from './BindingSection';
import { BookFacts } from './BookFacts';
import { FontField, FontImport } from './FontField';
import { LANGUAGES, MARGINS } from './words';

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
      <Field label="Titre">
        <InlineEdit value={book.title} maxLength={NAME_MAX} onCommit={title => set(retitle(book, title))} />
      </Field>
      <Field label="Auteur">
        <InlineEdit value={book.author} maxLength={NAME_MAX} onCommit={author => set({ author })} />
      </Field>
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
      <Swatches
        label="Couleur du texte"
        swatches={TEXT_SWATCHES}
        value={d.textColor}
        onChange={c => set({ defaults: { ...d, textColor: c } })}
        swatchLabel={c => `Couleur du texte ${c}`}
      />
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
