// The properties' Livre tab (openspec add-book-app, book-app « Structure du livre », « Polices du livre », « Calque
// texte riche et modèle « page texte » »; spec F-042b, F-067, F-069d, F-072, F-078): the book's title, author,
// language, margin profile (changing it offers to lay the main texts again at the new margins, never by itself), its
// binding (BindingSection), its text's font, size and colour by default, its imported fonts (their licence is the
// author's), its spine and endpapers.
import {
  adjustMainText,
  bookAlerts,
  makeFormat,
  slugFromTitle,
  TEXT_SWATCHES,
  type Book,
  type BookFormat,
  type FontRef,
  type MarginProfile,
} from '@slopesque/book';
import { useRef, useState } from 'react';
import {
  Button,
  cls,
  cssVars,
  Field,
  FileInput,
  Note,
  NumberStepper,
  Pressable,
  Segmented,
  Select,
  TextInput,
} from '../../../../design';
import { FONTS } from '../../../draw/editor/fonts';
import { changeDraw } from '../actions';
import type { BookAssets } from '../assets';
import { CoverProps } from '../cover/CoverProps';
import type { Live } from '../session/live';
import { loadPage } from '../session/pages';
import { useStudio } from '../session/state';
import { fillSheets, setBook } from '../session/structure';
import { BindingAlerts } from '../../print-check/BindingAlerts';
import { BindingSection } from './BindingSection';
import { BookFacts } from './BookFacts';

const LANGUAGES = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
];
const MARGINS: { value: MarginProfile; label: string }[] = [
  { value: 'screen', label: 'Écran' },
  { value: 'print', label: 'Impression' },
];
export const FONT_LICENCE =
  'La licence de cette police est à ta charge : vérifie qu’elle permet de l’employer dans un livre.';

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

/** Every page's main text laid again at the book's margins (`before`: the format they were laid for). */
async function adjustAll(live: Live, before: BookFormat) {
  let n = 0;
  const { book } = live.s.getState();
  for (const [i, ref] of book.pages.entries()) {
    if (ref.role !== 'interior') continue;
    const slot = await loadPage(live, ref.id);
    if (!slot?.page.mainText) continue;
    const now = live.s.getState().book;
    if (await changeDraw(live, ref.id, d => adjustMainText({ ...slot.page, draw: d }, before, now.format, i).draw)) n++;
  }
  return n;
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
  const fontFile = useRef<HTMLInputElement>(null);
  const [imported, setImported] = useState(false);
  const set = (patch: Partial<Book>) => setBook(live, patch);
  const d = book.defaults;
  const fonts = [
    ...FONTS.map(f => ({ value: `builtin:${f.key}`, label: f.label })),
    ...book.customFonts.map(f => ({ value: `book:${f.family}`, label: f.family })),
  ];
  const fontValue = d.fontFamily.kind === 'builtin' ? `builtin:${d.fontFamily.key}` : `book:${d.fontFamily.family}`;
  const importFont = async (file: File) => {
    const family =
      file.name
        .replace(/\.(woff2?|ttf|otf)$/i, '')
        .slice(0, 60)
        .trim() || 'Ma police';
    const assetId = await assets.put(file);
    if (!assetId) return say('Cette police n’a pas été gardée.');
    set({
      customFonts: [
        ...book.customFonts.filter(f => f.family !== family),
        { family, assetId, weight: 400, style: 'normal' },
      ],
    });
    setImported(true);
  };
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
            const n = await adjustAll(live, before);
            setBefore(null);
            say(n ? `${n} texte${n > 1 ? 's' : ''} ajusté${n > 1 ? 's' : ''} aux marges.` : 'Aucun texte à ajuster.');
          }}
        >
          Ajuster les textes aux marges…
        </Button>
      )}
      <BindingSection
        live={live}
        alerts={<BindingAlerts alerts={bookAlerts(book)} onFill={() => void fillSheets(live)} />}
      />
      <h3 className="mph-props-heading">Texte</h3>
      <div className="mph-props-row">
        <Field label="Police">
          <Select
            options={fonts}
            value={fontValue}
            onChange={v => {
              const at = v.indexOf(':');
              const name = v.slice(at + 1);
              const builtin = FONTS.find(x => x.key === name);
              const fontFamily: FontRef | null = v.startsWith('book:')
                ? { kind: 'book', family: name }
                : builtin
                  ? { kind: 'builtin', key: builtin.key }
                  : null;
              if (fontFamily) set({ defaults: { ...d, fontFamily } });
            }}
          />
        </Field>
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
      <Field as="div" label="Polices importées">
        {book.customFonts.length > 0 && (
          <ul className="mph-fonts">
            {book.customFonts.map(f => (
              <li key={f.family}>{f.family}</li>
            ))}
          </ul>
        )}
        <Button size="sm" variant="ghost" icon="font" onClick={() => fontFile.current?.click()}>
          Importer une police…
        </Button>
        <FileInput ref={fontFile} accept=".woff2,.woff,.ttf,.otf" onFiles={([f]) => f && void importFont(f)} />
        {imported && <Note>{FONT_LICENCE}</Note>}
      </Field>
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
