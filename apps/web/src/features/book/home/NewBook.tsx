// « Nouveau livre » (openspec add-book-app, « Nouveau livre »; spec F-040b): its title (required), its author (the
// Paramètres' name, changeable for this book), its format (three tiles at their ratio), its binding (« Relié » or
// « Non relié » and its cover's finish), its language, its interior pages (even, 4 at least, no maximum; by 4 when
// not bound, a sheet folding four pages; a note above 48), its margins (Écran or Impression), the base of its files'
// names (from the title until it is changed; emptied, from the title again) — and its cover, blank, at its format
// with its safe zone: a board's, or a soft sheet's without overhang.
import {
  createBook,
  DEFAULT_INTERIOR_PAGES,
  HARDCOVER,
  isSoft,
  isStapled,
  MIN_INTERIOR_PAGES,
  SADDLE_PAGES,
  SAFE_MM,
  slugFromTitle,
  TRIM_MM,
  type Binding,
  type BookShape,
  type BookWithPages,
  type Language,
  type MarginProfile,
} from '@slopesque/book';
import { useState } from 'react';
import { Button, Field, Modal, Note, NumberStepper, Segmented, Select, TextInput, cls, cssVars } from '../../../design';
import { snapToStep } from '../../../lib/number-step';
import { BindingChoice } from './BindingChoice';
import { cleanTitle, TITLE_MAX } from './dialogs';
import { FormatTiles } from './FormatTiles';
import { SHAPE_NAMES, sizeOf } from './model';

/** Above this many interior pages, the export and the first load of the published book take longer. */
export const MANY_PAGES = 48;
export const MANY_PAGES_NOTE =
  'Au-delà de 48 pages, l’export et le premier chargement du livre publié sont plus longs.';
export const TITLE_MISSING = 'Donne un titre à ton livre.';
/** The interior pages' help, by binding. */
export const PAGES_HELP: Readonly<Record<Binding['kind'], string>> = {
  hardcover: 'Un nombre pair, 4 au moins ; on en ajoute ensuite librement.',
  softcover: 'Par 4 : un livre agrafé se plie en feuilles de 4 pages.',
  perfectbound: 'Un nombre pair, 4 au moins ; on en ajoute ensuite librement.',
};

const MARGINS: Record<MarginProfile, string> = {
  screen: 'Zone de sécurité 5 mm (8 mm côté reliure) : plus de place pour lire à l’écran.',
  print: 'Zone de sécurité 10 mm (13 mm côté reliure) : rien n’est coupé à l’impression.',
};

export interface NewBookProps {
  author: string;
  busy?: boolean;
  onCreate: (b: BookWithPages) => void;
  onCancel: () => void;
}

/** The blank cover at its format's ratio, its safe zone drawn (in % of its sides): a board, or a soft sheet. */
function Preview({
  shape,
  margins,
  soft,
  title,
  author,
}: {
  shape: BookShape;
  margins: MarginProfile;
  soft: boolean;
  title: string;
  author: string;
}) {
  const trim = TRIM_MM[shape],
    safe = SAFE_MM[margins];
  return (
    <span
      className={cls('mph-new-sheet', `is-${shape}`, soft && 'is-soft')}
      style={cssVars({
        'mph-safe-x': `${(safe.outer / trim.w) * 100}%`,
        'mph-safe-y': `${(safe.outer / trim.h) * 100}%`,
      })}
    >
      <span className="mph-new-safe" />
      <b>{title || 'Sans titre'}</b>
      <span>{author}</span>
    </span>
  );
}

export function NewBook({ author: defaultAuthor, busy, onCreate, onCancel }: NewBookProps) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState(defaultAuthor);
  const [shape, setShape] = useState<BookShape>('square');
  const [binding, setBinding] = useState<Binding>(HARDCOVER);
  const [language, setLanguage] = useState<Language>('fr');
  const [pages, setPages] = useState(DEFAULT_INTERIOR_PAGES);
  const [margins, setMargins] = useState<MarginProfile>('screen');
  const [slug, setSlug] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const soft = isSoft(binding);
  const pageStep = isStapled(binding) ? SADDLE_PAGES : 2;
  const clean = cleanTitle(title);
  const files = slug ?? slugFromTitle(clean);
  return (
    <Modal
      title="Nouveau livre"
      size="lg"
      closeButton
      as="form"
      className="mph-new"
      onClose={onCancel}
      buttons={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Annuler
          </Button>
          <Button type="submit" disabled={busy}>
            Créer
          </Button>
        </>
      }
      onSubmit={e => {
        e.preventDefault();
        setTried(true);
        if (!clean || busy) return;
        const b = createBook({
          title: clean,
          author: author.trim() || defaultAuthor,
          shape,
          binding,
          language,
          interiorPages: pages,
          marginProfile: margins,
        });
        onCreate({ ...b, book: { ...b.book, slug: slugFromTitle(files) } });
      }}
    >
      <div className="mph-new-grid">
        <div className="mph-new-fields">
          <Field label="Titre" error={tried && !clean ? TITLE_MISSING : undefined}>
            <TextInput
              value={title}
              maxLength={TITLE_MAX}
              autoFocus
              aria-invalid={tried && !clean}
              onChange={e => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Auteur" help="Pris dans les Paramètres ; modifiable pour ce livre.">
            <TextInput value={author} maxLength={TITLE_MAX} onChange={e => setAuthor(e.target.value)} />
          </Field>
          <FormatTiles value={shape} onChange={setShape} />
          <BindingChoice
            value={binding}
            onChange={b => {
              setBinding(b);
              // a soft book's sheets fold four pages: the count goes onto that grid
              if (isStapled(b)) setPages(n => snapToStep(n, { min: MIN_INTERIOR_PAGES, step: SADDLE_PAGES }).value);
            }}
          />
          <Field label="Langue du livre" help="Les mots du lecteur (« Page suivante », « Son »…) et ses informations.">
            <Select
              value={language}
              onChange={v => setLanguage(v === 'en' ? 'en' : 'fr')}
              options={[
                { value: 'fr', label: 'Français' },
                { value: 'en', label: 'English' },
              ]}
            />
          </Field>
          <Field label="Pages intérieures" as="div" help={PAGES_HELP[binding.kind]}>
            <NumberStepper
              aria-label="Pages intérieures"
              value={pages}
              min={MIN_INTERIOR_PAGES}
              step={pageStep}
              onChange={setPages}
            />
          </Field>
          {pages > MANY_PAGES && <Note tone="pending">{MANY_PAGES_NOTE}</Note>}
          <Field label="Marges" as="div" help={MARGINS[margins]}>
            <Segmented
              label="Marges"
              fill
              value={margins}
              onChange={setMargins}
              options={[
                { value: 'screen', label: 'Écran' },
                { value: 'print', label: 'Impression' },
              ]}
            />
          </Field>
          <Field label="Nom des fichiers" help={`${files}.html, ${files}.epub, ${files}.mph…`}>
            <TextInput
              value={files}
              maxLength={60}
              onChange={e => setSlug(e.target.value)}
              onBlur={() => setSlug(slug === null || !slug.trim() ? null : slugFromTitle(slug))}
            />
          </Field>
        </div>
        <div className="mph-new-preview" aria-hidden="true">
          <Preview shape={shape} margins={margins} soft={soft} title={clean} author={author} />
          <span className="mph-new-line">
            {SHAPE_NAMES[shape]} · {sizeOf(shape)} · {pages} pages + couverture{soft ? ' souple' : ''}
          </span>
        </div>
      </div>
    </Modal>
  );
}
