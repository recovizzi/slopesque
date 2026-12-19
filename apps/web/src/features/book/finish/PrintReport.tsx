// The print report before the printer's PDFs (spec « Rapport d'impression avant le PDF imprimeur », F-192, F-097,
// F-097e, F-098): « Rapport d'impression · 2 pages à vérifier » (the pages with an alert not checked), each risk a line
// — its page, its sentence, red for a danger — that closes the window on its page, its element chosen, and beside it
// « Contrôler » / « Contrôlé » (a checked line stays, lightly tinted, no longer counted); never a block. The book's
// binding lines come first (F-065b, F-097b: what printing asks of a soft book's pages), with their fix. With the Écran
// margins, it recalls that they are reduced and offers to read it with the Impression ones (the book left as it is).
import { pagesToCheck, type Book, type BookAlert, type BookReport } from '@slopesque/book';
import { Button, cls, Icon, Note, Pressable, Stack } from '../../../design';
import { BindingAlerts, type BindingFixes } from '../print-check/BindingAlerts';
import { CheckToggle } from '../print-check/CheckToggle';
import { NOTHING_TO_SAY } from '../print-check/PrintCheckSection';
import { toCheckWords, uncheckedWords } from '../print-check/report';

export interface PrintReportProps {
  report: BookReport | null;
  /** The book's binding lines, and their fixes (null: the book is not changed here). */
  binding: readonly BookAlert[];
  fix: BindingFixes | null;
  /** An alert of the page `pageId` (null: a line of the book) checked or given back (null: not here). */
  onCheck: ((pageId: string | null, key: string) => void) | null;
  profile: Book['format']['marginProfile'];
  /** Read with the Impression margins (the book in Écran). */
  printMargins: boolean;
  onPrintMargins(on: boolean): void;
  onOpen(pageId: string, layerId: string | null): void;
}

export function PrintReport(p: PrintReportProps) {
  const { report, binding, fix, onCheck, profile, printMargins, onPrintMargins, onOpen } = p;
  const toCheck = report && pagesToCheck(report.pages);
  const heading = report === null ? 'Contrôle des pages…' : toCheck ? toCheckWords(toCheck) : null;
  return (
    <Stack as="section" gap={3} align="stretch" aria-label="Rapport d’impression">
      <h3 className="mph-pdf-heading">Rapport d’impression{heading && ` · ${heading}`}</h3>
      <BindingAlerts alerts={binding} fix={fix} onCheck={onCheck && (a => onCheck(null, a.key))} />
      {!!report?.unread.length && <Note tone="alert">{uncheckedWords(report.unread.length)}</Note>}
      {report && !report.pages.length && !report.unread.length && !binding.length && (
        <Note>
          <Icon name="check" size={13} /> {NOTHING_TO_SAY}
        </Note>
      )}
      {!!report?.pages.length && (
        <Stack as="ul" gap={2} align="stretch">
          {report.pages.flatMap(page =>
            page.alerts.map(a => (
              <li key={`${page.pageId}:${a.key}`} className={cls('mph-pdf-alert', a.checked && 'is-checked')}>
                <Pressable
                  bare
                  className={cls('mph-pdf-risk', `is-${a.level}`)}
                  onClick={() => onOpen(page.pageId, a.layerIds[0] ?? null)}
                >
                  <span className="mph-pdf-risk-page">{page.label}</span>
                  <span className="mph-pdf-risk-text">{a.message}</span>
                  <Icon name="chevronRight" size={14} />
                </Pressable>
                {onCheck && <CheckToggle checked={a.checked} onToggle={() => onCheck(page.pageId, a.key)} />}
              </li>
            )),
          )}
        </Stack>
      )}
      {profile === 'screen' && (
        <Note tone="pending" as="div">
          {printMargins
            ? 'Rapport fait avec les marges d’impression ; le livre garde ses marges Écran.'
            : 'Tes marges sont réduites (profil Écran).'}{' '}
          <Button variant="ghost" size="xs" onClick={() => onPrintMargins(!printMargins)}>
            {printMargins ? 'Revenir aux marges du livre' : 'Voir avec les marges d’impression'}
          </Button>
        </Note>
      )}
    </Stack>
  );
}
