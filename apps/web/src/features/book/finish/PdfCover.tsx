// « PDF » › Imprimeur › Couverture (spec F-193, F-193b): a hard book's cover in one piece — its spine from the sheets,
// the paper's and the board's thickness (the printer's figures, written here), its fold marks if wanted —; a soft
// book's in two pages — the outside and the inside of its cover, its cut and fold marks if wanted: a stapled one's
// without a spine, a perfect bound one's with its spine from the pages and the paper's thickness by page (the printer's
// figure, written here). Each said a generic template, to check with the printer's own. A thickness is written like
// every number of the studio (NumberStepper): brought into its range at its precision, a sentence saying so.
import {
  coverSpineMm,
  hasSpine,
  interiorCount,
  isSoft,
  PERFECT_COVER_MM,
  PERFECT_PAGE_MM,
  perfectSpineMm,
  PRINT_BOARD_RANGE_MM,
  PRINT_PAGE_RANGE_MM,
  PRINT_PAPER_MM,
  PRINT_PAPER_RANGE_MM,
  sheetsOf,
} from '@slopesque/book';
import { useState, type ReactNode } from 'react';
import { Button, Checkbox, Field, Note, NumberStepper, Stack } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { makeCoverPdf, type CoverPdfOptions } from '../export';
import { useStudio } from '../session/state';
import type { MakeOrder } from './making';

/** « 0,1 » as the field shows it. */
export const frMm = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

/** A thickness's field: its label, its value brought into `range` (mm). */
function MmField(p: { label: string; value: number; range: MmRange; onChange(mm: number): void }) {
  return (
    <Field label={p.label} as="div">
      <NumberStepper aria-label={p.label} value={p.value} {...p.range} onChange={p.onChange} />
    </Field>
  );
}

type MmRange = { min: number; max: number; step: number };

export interface CoverPdfProps {
  /** The file's estimated weight. */
  bytes: number;
  busy: boolean;
  make(order: MakeOrder): void;
}

/** The cover's section, as the book is bound. */
export function CoverPdf(props: CoverPdfProps) {
  const kind = useStudio(s => (!isSoft(s.book) ? 'hard' : hasSpine(s.book) ? 'perfect' : 'stapled'));
  if (kind === 'hard') return <HardCover {...props} />;
  return kind === 'perfect' ? <PerfectCover {...props} /> : <SoftCover {...props} />;
}

/** The section's frame: its heading, what the file holds, its options, the template's note, its button. */
function CoverSection({
  holds,
  options,
  bytes,
  busy,
  make,
  children,
}: CoverPdfProps & { holds: string; options: CoverPdfOptions; children: ReactNode }) {
  return (
    <Stack as="section" gap={3} align="stretch" aria-label="Couverture">
      <h3 className="mph-pdf-heading">Couverture</h3>
      <p className="mph-out-small">{holds}</p>
      {children}
      <div className="mph-out-actions">
        <Button
          variant="ghost"
          icon="download"
          disabled={busy}
          onClick={() =>
            make({
              label: 'Préparation de la couverture',
              version: 'PDF couverture',
              make: ctx => makeCoverPdf(ctx, options),
            })
          }
        >
          Couverture ({formatBytes(bytes)})
        </Button>
      </div>
    </Stack>
  );
}

function HardCover(props: CoverPdfProps) {
  const book = useStudio(s => s.book);
  const [marks, setMarks] = useState(true);
  const [paperMm, setPaperMm] = useState(PRINT_PAPER_MM);
  const [boardMm, setBoardMm] = useState(book.cover.boardMm);
  const figures = { paperMm, boardMm };
  const spine = coverSpineMm({ sheets: sheetsOf(book), ...figures });
  return (
    <CoverSection
      {...props}
      holds="D’un seul tenant : rabat, quatrième, charnière, dos, charnière, couverture, rabat (rabats de 15 mm)."
      options={{ ...figures, marks }}
    >
      <div className="mph-pdf-fields">
        <MmField label="Papier (mm par feuille)" value={paperMm} range={PRINT_PAPER_RANGE_MM} onChange={setPaperMm} />
        <MmField label="Carton (mm)" value={boardMm} range={PRINT_BOARD_RANGE_MM} onChange={setBoardMm} />
      </div>
      {spine !== null && (
        <p className="mph-out-small">
          Dos de {frMm(spine)} mm pour {interiorCount(book)} pages ({sheetsOf(book)} feuilles × {frMm(figures.paperMm)}{' '}
          mm + 2 cartons de {frMm(figures.boardMm)} mm).
        </p>
      )}
      <Checkbox checked={marks} onChange={setMarks} label="Repères de pli" />
      <Note tone="pending" size="sm">
        Gabarit générique : vérifie-le avec celui de ton imprimeur avant d’envoyer le fichier.
      </Note>
    </CoverSection>
  );
}

function SoftCover(props: CoverPdfProps) {
  const boardMm = useStudio(s => s.book.cover.boardMm);
  const [marks, setMarks] = useState(true);
  return (
    <CoverSection
      {...props}
      holds="Deux pages : l’extérieur et l’intérieur de la couverture, chacune ses deux faces côte à côte avec 3 mm de fond perdu, sans dos."
      // a soft cover has no spine: the thicknesses are not read
      options={{ paperMm: PRINT_PAPER_MM, boardMm, marks }}
    >
      <Checkbox checked={marks} onChange={setMarks} label="Traits de coupe et repère de pli" />
      <Note tone="pending" size="sm">
        Gabarit générique : vérifie-le avec ton imprimeur, qui compense aussi le décalage des feuilles d’un livre
        agrafé.
      </Note>
    </CoverSection>
  );
}

function PerfectCover(props: CoverPdfProps) {
  const book = useStudio(s => s.book);
  const [marks, setMarks] = useState(true);
  const [paperMm, setPaperMm] = useState(PERFECT_PAGE_MM);
  const pages = interiorCount(book);
  return (
    <CoverSection
      {...props}
      holds="Deux pages : l’extérieur (quatrième, dos, couverture) et l’intérieur de la couverture, avec 3 mm de fond perdu."
      // the board is not read: a soft cover has none
      options={{ paperMm, boardMm: book.cover.boardMm, marks }}
    >
      <MmField label="Papier (mm par page)" value={paperMm} range={PRINT_PAGE_RANGE_MM} onChange={setPaperMm} />
      <p className="mph-out-small">
        Dos de {frMm(perfectSpineMm(pages, paperMm))} mm pour {pages} pages ({pages} × {frMm(paperMm)} mm +{' '}
        {frMm(PERFECT_COVER_MM)} mm de couverture).
      </p>
      <Checkbox checked={marks} onChange={setMarks} label="Traits de coupe et repères de pli" />
      <Note tone="pending" size="sm">
        Gabarit générique : vérifie la largeur du dos avec ton imprimeur, selon son papier.
      </Note>
    </CoverSection>
  );
}
