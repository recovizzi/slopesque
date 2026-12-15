// « PDF » › Imprimeur (spec F-192, F-193; « Rapport d'impression avant le PDF imprimeur », « PDF couverture
// imprimeur »): the print report first, then the interior pages (300 dpi, the bleed, the trim marks if wanted) and,
// apart, the cover in one piece — its spine from the sheets, the paper's and the board's thickness (the printer's
// figures, written here), its fold marks if wanted — said a generic template, to check with the printer's own.
import {
  coverSpineMm,
  PRINT_BOARD_RANGE_MM,
  PRINT_PAPER_MM,
  PRINT_PAPER_RANGE_MM,
  sheetsOf,
  interiorCount,
} from '@slopesque/book';
import { useState } from 'react';
import { Button, Checkbox, Field, Note, Stack, TextInput } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { makeCoverPdf, makePrintPdf } from '../export';
import { useStudio } from '../studio/session/state';
import { useFinish } from './context';
import type { MakeOrder } from './making';
import { useBookReport } from './print-report';
import { PrintReport } from './PrintReport';
import type { Weigh } from './weights';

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

export function PdfPrint({ weigh, busy, make }: { weigh: Weigh; busy: boolean; make(order: MakeOrder): void }) {
  const finish = useFinish();
  const book = useStudio(s => s.book);
  const [printMargins, setPrintMargins] = useState(false);
  const report = useBookReport(finish.renders, book, printMargins && book.format.marginProfile === 'screen');
  const [cropMarks, setCropMarks] = useState(true);
  const [foldMarks, setFoldMarks] = useState(true);
  const [paper, setPaper] = useState(frMm(PRINT_PAPER_MM));
  const [board, setBoard] = useState(frMm(book.cover.boardMm));
  const paperMm = readMm(paper, PRINT_PAPER_RANGE_MM);
  const boardMm = readMm(board, PRINT_BOARD_RANGE_MM);
  const cover = paperMm !== null && boardMm !== null ? { paperMm, boardMm } : null;
  const spine = cover && coverSpineMm({ sheets: sheetsOf(book), ...cover });
  const w = weigh();
  return (
    <>
      <PrintReport
        report={report}
        profile={book.format.marginProfile}
        printMargins={printMargins}
        onPrintMargins={setPrintMargins}
        onOpen={finish.openPage}
      />
      <Stack as="section" gap={3} align="stretch" aria-label="Pages intérieures">
        <h3 className="mph-pdf-heading">Pages intérieures</h3>
        <p className="mph-out-small">
          Une page par page, à 300 dpi, avec 3 mm de fond perdu en haut, en bas et sur le bord extérieur.
        </p>
        <Checkbox checked={cropMarks} onChange={setCropMarks} label="Traits de coupe" />
        <div className="mph-out-actions">
          <Button
            icon="printer"
            disabled={busy}
            onClick={() =>
              make({
                label: 'Préparation des pages',
                version: 'PDF imprimeur',
                make: ctx => makePrintPdf(ctx, { marks: cropMarks }),
              })
            }
          >
            Pages intérieures ({formatBytes(w.pdfPrint)})
          </Button>
        </div>
      </Stack>
      <Stack as="section" gap={3} align="stretch" aria-label="Couverture">
        <h3 className="mph-pdf-heading">Couverture</h3>
        <p className="mph-out-small">
          D’un seul tenant : rabat, quatrième, charnière, dos, charnière, couverture, rabat (rabats de 15 mm).
        </p>
        <div className="mph-pdf-fields">
          <Field label="Papier (mm par feuille)" error={paperMm === null ? between(PRINT_PAPER_RANGE_MM) : undefined}>
            <TextInput inputMode="decimal" value={paper} onChange={e => setPaper(e.currentTarget.value)} />
          </Field>
          <Field label="Carton (mm)" error={boardMm === null ? between(PRINT_BOARD_RANGE_MM) : undefined}>
            <TextInput inputMode="decimal" value={board} onChange={e => setBoard(e.currentTarget.value)} />
          </Field>
        </div>
        {cover && spine !== null && (
          <p className="mph-out-small">
            Dos de {frMm(spine)} mm pour {interiorCount(book)} pages ({sheetsOf(book)} feuilles × {frMm(cover.paperMm)}{' '}
            mm + 2 cartons de {frMm(cover.boardMm)} mm).
          </p>
        )}
        <Checkbox checked={foldMarks} onChange={setFoldMarks} label="Repères de pli" />
        <Note tone="pending" size="sm">
          Gabarit générique : vérifie-le avec celui de ton imprimeur avant d’envoyer le fichier.
        </Note>
        <div className="mph-out-actions">
          <Button
            variant="ghost"
            icon="download"
            disabled={busy || !cover}
            onClick={() =>
              cover &&
              make({
                label: 'Préparation de la couverture',
                version: 'PDF couverture',
                make: ctx => makeCoverPdf(ctx, { ...cover, marks: foldMarks }),
              })
            }
          >
            Couverture ({formatBytes(w.pdfCover)})
          </Button>
        </div>
      </Stack>
    </>
  );
}
