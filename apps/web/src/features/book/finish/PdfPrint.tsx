// « PDF » › Imprimeur (spec F-192, F-193; « Rapport d'impression avant le PDF imprimeur », « PDF couverture
// imprimeur »): the print report first — the book's binding lines and their fixes, then each page's risks —, then the
// interior pages (300 dpi, the bleed, the trim marks if wanted) and, apart, the cover (PdfCover.tsx).
import { bookAlerts } from '@slopesque/book';
import { useMemo, useState } from 'react';
import { Button, Checkbox, Stack } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { makePrintPdf } from '../export';
import { rebind } from '../studio/session/binding';
import { fillSheets } from '../studio/session/structure';
import { useStudio } from '../studio/session/state';
import { useFinish } from './context';
import type { MakeOrder } from './making';
import { CoverPdf } from './PdfCover';
import { useBookReport } from '../print-check/report';
import { toggleCheck } from '../studio/session/checks';
import { pageReader } from '../studio/session/stored-pages';
import { PrintReport } from './PrintReport';
import type { Weigh } from './weights';

export function PdfPrint({ weigh, busy, make }: { weigh: Weigh; busy: boolean; make(order: MakeOrder): void }) {
  const finish = useFinish();
  const book = useStudio(s => s.book);
  const slots = useStudio(s => s.slots);
  const [printMargins, setPrintMargins] = useState(false);
  const read = useMemo(() => pageReader(finish.live, slots), [finish.live, slots]);
  const report = useBookReport(read, book, printMargins && book.format.marginProfile === 'screen');
  const [cropMarks, setCropMarks] = useState(true);
  const w = weigh();
  return (
    <>
      <PrintReport
        report={report}
        binding={bookAlerts(book)}
        fix={
          finish.writable
            ? { fill: () => void fillSheets(finish.live), rebind: b => void rebind(finish.live, b) }
            : null
        }
        onCheck={finish.writable ? (pageId, key) => void toggleCheck(finish.live, pageId, key) : null}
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
      <CoverPdf bytes={w.pdfCover} busy={busy} make={make} />
    </>
  );
}
