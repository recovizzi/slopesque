// The properties' Impression tab (openspec add-book-app, « Vérifier une page et l'onglet Impression », « Contrôle
// d'impression », « Alertes contrôlées »; spec F-097d, F-097, F-097e, F-095): « Cette page » / « Tout le livre ». The
// page open: its alerts (AlertList), or « Rien à signaler pour l'impression. ». The whole book: its binding lines first
// (BindingAlerts: on the way to the printer only, never a dot), then each page with alerts under its name — choosing an
// alert of another page goes there —, « Vérification des pages… » while they are read, and the pages that could not be read said apart. Each alert with its fix and
// « Contrôler » / « Contrôlé ». Then « Repères d'impression », the marks shown in the editor or not.
import type { BookAlert, BookReport, PrintAlert } from '@slopesque/book';
import { Icon, LoadingState, Note, Segmented, Stack, Switch } from '../../../design';
import { AlertList } from './AlertList';
import { BindingAlerts, type BindingFixes } from './BindingAlerts';
import { uncheckedWords, type PrintFilter } from './report';

export const NOTHING_TO_SAY = 'Rien à signaler pour l’impression.';

const FILTERS: { value: PrintFilter; label: string }[] = [
  { value: 'page', label: 'Cette page' },
  { value: 'book', label: 'Tout le livre' },
];

export interface PrintCheckSectionProps {
  filter: PrintFilter;
  onFilter(filter: PrintFilter): void;
  /** The page open: its label (« 4 », « C1 ») and its alerts; null while it is read. */
  page: { id: string; label: string; alerts: readonly PrintAlert[] } | null;
  /** The book's own lines. */
  lines: readonly BookAlert[];
  /** The whole book's report: its pages with alerts, the pages not read (null: being read). */
  report: BookReport | null;
  /** An alert chosen: its page open, its element chosen. */
  onChoose(pageId: string, alert: PrintAlert): void;
  /** null: the book is not changed here (no fix, no toggle). */
  onFix: ((pageId: string, alert: PrintAlert) => void) | null;
  /** An alert of the page `pageId` (null: a line of the book) checked or given back. */
  onCheck: ((pageId: string | null, key: string) => void) | null;
  bindingFix: BindingFixes | null;
  marksShown: boolean;
  onMarksShown: (shown: boolean) => void;
}

const nothing = (
  <Note>
    <Icon name="check" size={13} /> {NOTHING_TO_SAY}
  </Note>
);

export function PrintCheckSection(p: PrintCheckSectionProps) {
  const { filter, page, lines, report, onChoose, onFix, onCheck } = p;
  const listOf = (pageId: string, label: string, alerts: readonly PrintAlert[]) => (
    <AlertList
      alerts={alerts}
      label={`Alertes de la page ${label}`}
      onChoose={a => onChoose(pageId, a)}
      onFix={onFix && (a => onFix(pageId, a))}
      onCheck={onCheck && (a => onCheck(pageId, a.key))}
    />
  );
  return (
    <Stack as="section" gap={3} align="stretch" aria-label="Impression">
      <Segmented options={FILTERS} value={filter} onChange={p.onFilter} label="Alertes montrées" size="xs" fill />
      {filter === 'page' &&
        (page === null ? (
          <LoadingState>Lecture de la page…</LoadingState>
        ) : page.alerts.length ? (
          listOf(page.id, page.label, page.alerts)
        ) : (
          nothing
        ))}
      {filter === 'book' && (
        <>
          <BindingAlerts alerts={lines} fix={p.bindingFix} onCheck={onCheck && (a => onCheck(null, a.key))} />
          {report === null ? (
            <LoadingState>Vérification des pages…</LoadingState>
          ) : (
            <>
              {!!report.unread.length && <Note tone="alert">{uncheckedWords(report.unread.length)}</Note>}
              {!report.pages.length && !report.unread.length && !lines.length && nothing}
            </>
          )}
          {report?.pages.map(r => (
            <Stack key={r.pageId} as="section" gap={2} align="stretch" aria-label={r.name}>
              <h4 className="mph-print-page">
                <span className="mph-print-page-label">{r.label}</span> {r.name}
              </h4>
              {listOf(r.pageId, r.label, r.alerts)}
            </Stack>
          ))}
        </>
      )}
      <Switch checked={p.marksShown} onChange={p.onMarksShown} label="Repères d’impression" />
    </Stack>
  );
}
