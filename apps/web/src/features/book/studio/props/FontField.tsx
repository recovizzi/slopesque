// The Livre tab's text font (openspec add-book-app, book-app « Polices du livre », « Polices importées »; spec F-078):
// the « Police » list — the bundled fonts then the book's own, each a typed `FontRef` — and the import of a font file,
// named after the file, its licence the author's.
import type { Book, FontRef } from '@slopesque/book';
import { useRef, useState } from 'react';
import { Button, Field, FileInput, Note, Select } from '../../../../design';
import { FONTS } from '../../../../fonts';
import type { BookAssets } from '../../session/assets';

const FONT_LICENCE = 'La licence de cette police est à ta charge : vérifie qu’elle permet de l’employer dans un livre.';

interface FontOption {
  ref: FontRef;
  label: string;
}

const sameFont = (a: FontRef, b: FontRef) =>
  a.kind === 'builtin' ? b.kind === 'builtin' && a.key === b.key : b.kind === 'book' && a.family === b.family;

/** The fonts a book's text may be in: the bundled ones, then its own. */
const fontOptions = (book: Book): FontOption[] => [
  ...FONTS.map(f => ({ ref: { kind: 'builtin', key: f.key } satisfies FontRef, label: f.label })),
  ...book.customFonts.map(f => ({ ref: { kind: 'book', family: f.family } satisfies FontRef, label: f.family })),
];

/** The « Police » list: the font chosen, as a `FontRef`. */
export function FontField({ book, onChange }: { book: Book; onChange(font: FontRef): void }) {
  const options = fontOptions(book);
  return (
    <Field label="Police">
      <Select
        options={options.map((o, i) => ({ value: i, label: o.label }))}
        value={options.findIndex(o => sameFont(o.ref, book.defaults.fontFamily))}
        onChange={v => {
          const picked = options[Number(v)];
          if (picked) onChange(picked.ref);
        }}
      />
    </Field>
  );
}

/** The family a font file is named by: its file name without its extension. */
const familyOfFile = (file: File) =>
  file.name
    .replace(/\.(woff2?|ttf|otf)$/i, '')
    .slice(0, 60)
    .trim() || 'Ma police';

/** « Polices importées »: the book's own fonts and the button importing one (kept among the book's files). */
export function FontImport({
  book,
  assets,
  onChange,
  say,
}: {
  book: Book;
  assets: BookAssets;
  onChange(customFonts: Book['customFonts']): void;
  say(m: string): void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [imported, setImported] = useState(false);
  const importFont = async (f: File) => {
    const family = familyOfFile(f);
    const assetId = await assets.put(f);
    if (!assetId) return say('Cette police n’a pas été gardée.');
    onChange([...book.customFonts.filter(x => x.family !== family), { family, assetId, weight: 400, style: 'normal' }]);
    setImported(true);
  };
  return (
    <Field as="div" label="Polices importées">
      {book.customFonts.length > 0 && (
        <ul className="mph-fonts">
          {book.customFonts.map(f => (
            <li key={f.family}>{f.family}</li>
          ))}
        </ul>
      )}
      <Button size="sm" variant="ghost" icon="font" onClick={() => file.current?.click()}>
        Importer une police…
      </Button>
      <FileInput ref={file} accept=".woff2,.woff,.ttf,.otf" onFiles={([f]) => f && void importFont(f)} />
      {imported && <Note>{FONT_LICENCE}</Note>}
    </Field>
  );
}
