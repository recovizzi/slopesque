// « PDF » › Imprimeur › Couverture (spec F-193, F-193b): a hard book's cover in one piece — its spine from the sheets,
// the paper's and the board's thickness (the printer's figures, written here), its fold marks if wanted —; a soft
// book's in two pages — the outside and the inside of its cover, no spine, its cut and fold marks if wanted. Each said
// a generic template, to check with the printer's own.
import {
  coverSpineMm,
  interiorCount,
  isSoft,
  PRINT_BOARD_RANGE_MM,
  PRINT_PAPER_MM,
  PRINT_PAPER_RANGE_MM,
  sheetsOf,
} from '@slopesque/book';
import { useState, type ReactNode } from 'react';
import { Button, Checkbox, Field, Note, Stack, TextInput } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { makeCoverPdf, type CoverPdfOptions } from '../export';
import { useStudio } from '../studio/session/state';
import type { MakeOrder } from './making';

/** « 0,1 » as the field shows it. */
export const frMm = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

/** A thickness written in the field (« 0,12 » or « 0.12 »), or null when it is not one within `range`. */
export function readMm(text: string, range: { min: number; max: number }): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d*\.?\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= range.min && n <= range.max ? n : null;
}

const between = (r: { min: number; max: number }) => `Entre ${frMm(r.min)} et ${frMm(r.max)} mm.`;

export interface CoverPdfProps {
  /** The file's estimated weight. */
  bytes: number;
  busy: boolean;
  make(order: MakeOrder): void;
}

/** The cover's section, as the book is bound. */
export function CoverPdf(props: CoverPdfProps) {
  const soft = useStudio(s => isSoft(s.book));
  return soft ? <SoftCover {...props} /> : <HardCover {...props} />;
}

/** The section's frame: its heading, what the file holds, its options, the template's note, its button. */
function CoverSection({
  holds,
  options,
  bytes,
  busy,
  make,
  children,
}: CoverPdfProps & { holds: string; options: CoverPdfOptions | null; children: ReactNode }) {
  return (
    <Stack as="section" gap={3} align="stretch" aria-label="Couverture">
      <h3 className="mph-pdf-heading">Couverture</h3>
      <p className="mph-out-small">{holds}</p>
      {children}
      <div className="mph-out-actions">
        <Button
          variant="ghost"
          icon="download"
          disabled={busy || !options}
          onClick={() =>
            options &&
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
  const [paper, setPaper] = useState(frMm(PRINT_PAPER_MM));
  const [board, setBoard] = useState(frMm(book.cover.boardMm));
  const paperMm = readMm(paper, PRINT_PAPER_RANGE_MM);
  const boardMm = readMm(board, PRINT_BOARD_RANGE_MM);
  const figures = paperMm !== null && boardMm !== null ? { paperMm, boardMm } : null;
  const spine = figures && coverSpineMm({ sheets: sheetsOf(book), ...figures });
  return (
    <CoverSection
      {...props}
      holds="D’un seul tenant : rabat, quatrième, charnière, dos, charnière, couverture, rabat (rabats de 15 mm)."
      options={figures && { ...figures, marks }}
    >
      <div className="mph-pdf-fields">
        <Field label="Papier (mm par feuille)" error={paperMm === null ? between(PRINT_PAPER_RANGE_MM) : undefined}>
          <TextInput inputMode="decimal" value={paper} onChange={e => setPaper(e.currentTarget.value)} />
        </Field>
        <Field label="Carton (mm)" error={boardMm === null ? between(PRINT_BOARD_RANGE_MM) : undefined}>
          <TextInput inputMode="decimal" value={board} onChange={e => setBoard(e.currentTarget.value)} />
        </Field>
      </div>
      {figures && spine !== null && (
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
