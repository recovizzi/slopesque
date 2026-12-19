// The properties' Impression tab in the studio (openspec add-book-app, « Vérifier une page et l'onglet Impression »,
// « Alertes contrôlées »; spec F-097d, F-097e): the print check's view (print-check/PrintCheckSection.tsx) given the
// page open's alerts, the whole book's (its lines, its pages read by the session: those in memory as they are now),
// and what its buttons do — an alert chosen opens its page and chooses its element; a fix applied by the page's editor
// (one undo step; another page opened first); « Contrôler » / « Contrôlé » one step of the structure's history; the
// book's lines fixed by its structure. Nothing changes a book that is only read.
import { applyPrintFix, bookAlerts, pageLabel, printCheck, printZones, type PrintAlert } from '@slopesque/book';
import { useMemo } from 'react';
import { PrintCheckSection } from '../../print-check/PrintCheckSection';
import { useBookReport } from '../../print-check/report';
import { changeDraw } from '../actions';
import { rebind } from '../../session/binding';
import { toggleCheck } from '../../session/checks';
import type { Live } from '../../session/live';
import { chooseOnPage, goTo, onEditor } from '../../session/pages';
import { indexOf, useStudio } from '../../session/state';
import { pageReader } from '../../session/stored-pages';
import { fillSheets } from '../../session/structure';

export function PrintTab({ live }: { live: Live }) {
  const book = useStudio(s => s.book);
  const id = useStudio(s => s.current);
  const slots = useStudio(s => s.slots);
  const filter = useStudio(s => s.printFilter);
  const marksShown = useStudio(s => s.marksShown);
  const writable = useStudio(s => s.writable);
  const read = useMemo(() => pageReader(live, slots), [live, slots]);
  const report = useBookReport(read, book, false, filter === 'book');
  const slot = slots.get(id);
  const page = slot && { id, label: pageLabel(book.pages, indexOf(book, id)), alerts: printCheck(slot.page, book) };
  const fix = (pageId: string, a: PrintAlert) => {
    const apply = () => {
      const at = live.s.getState().slots.get(pageId)?.page;
      if (at) void changeDraw(live, pageId, d => applyPrintFix(d, a, printZones({ ...at, draw: d }, book)));
    };
    if (pageId === live.s.getState().current) return apply();
    goTo(live, pageId);
    onEditor(live, pageId, apply);
  };
  return (
    <PrintCheckSection
      filter={filter}
      onFilter={f => live.s.getState().set({ printFilter: f })}
      page={page ?? null}
      lines={bookAlerts(book)}
      report={report}
      onChoose={(pageId, a) => {
        goTo(live, pageId);
        chooseOnPage(live, pageId, a.layerIds);
      }}
      onFix={writable ? fix : null}
      onCheck={writable ? (pageId, key) => void toggleCheck(live, pageId, key) : null}
      bindingFix={writable ? { fill: () => void fillSheets(live), rebind: b => void rebind(live, b) } : null}
      marksShown={marksShown}
      onMarksShown={on => live.s.getState().set({ marksShown: on })}
    />
  );
}
