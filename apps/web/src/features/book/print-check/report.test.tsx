// @vitest-environment happy-dom
// The print report of the whole book (F-192, F-097d, F-097e): the pages with alerts in the book's order, by label and
// name, a page that does not read left out; a page whose alerts are all checked listed, not counted; the report's
// heading counts only the pages still to check, each line with « Contrôler » / « Contrôlé ».
import { printCheck, type Page } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { addLayer, FULL_PROFILE, makeShape } from '@slopesque/draw';
import { act, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrintReport, type PrintReportProps } from '../finish/PrintReport';
import { bookReport, pagesToCheck, REPORT_DELAY, toCheckWords, useBookReport, type ReportPage } from './report';

/** The page with a rectangle whose stroke is too thin to print; `checked`: its alert checked. */
function thin(page: Page, checked = false): Page {
  const shape = makeShape(page.draw, { shape: 'rect', w: 400, h: 300, strokeWidth: 0.3 }, { x: 600, y: 600 });
  const r = addLayer(page.draw, shape, FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  const out = { ...page, draw: r.doc };
  return checked ? { ...out, checked: [printCheck(out, squareBook().book)[0].key] } : out;
}

async function reportOf(edit: (pages: Page[]) => void, unread: number[] = []) {
  const b = squareBook();
  edit(b.pages);
  const byId = new Map(b.pages.map((p, i) => [p.id, unread.includes(i) ? null : p]));
  return bookReport(async ref => byId.get(ref.id) ?? null, b.book, false);
}

describe('the book’s report', () => {
  it('its pages with alerts in order, by label and name; a page that does not read left out', async () => {
    const report = await reportOf(pages => [1, 3, 4].forEach(i => (pages[i] = thin(pages[i]))), [4]);
    expect(report.map(r => [r.label, r.name])).toEqual([
      ['1', 'Page 1'],
      ['3', 'Page 3'],
    ]);
    expect(pagesToCheck(report)).toBe(2);
    expect(toCheckWords(2)).toBe('2 pages à vérifier');
  });

  it('a page whose alerts are all checked is listed, not counted', async () => {
    const report = await reportOf(pages => {
      pages[1] = thin(pages[1], true);
      pages[3] = thin(pages[3]);
    });
    expect(report).toHaveLength(2);
    expect(report[0].alerts[0].checked).toBe(true);
    expect(pagesToCheck(report)).toBe(1);
  });
});

describe('the open book’s report', () => {
  afterEach(() => void vi.useRealTimers());

  /** The book with one thin stroke on page 1, its reader counted. */
  function reading() {
    const b = squareBook();
    b.pages[1] = thin(b.pages[1]);
    const byId = new Map(b.pages.map(p => [p.id, p]));
    const read = vi.fn(async (ref: { id: string }) => byId.get(ref.id) ?? null);
    return { book: b.book, read };
  }
  const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  it('is read a moment after it is asked, nothing meanwhile; not read while it is not shown', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { book, read } = reading();
    const hook = renderHook(({ on }) => useBookReport(read, book, false, on), { initialProps: { on: false } });
    await later(REPORT_DELAY * 2);
    expect(read).not.toHaveBeenCalled();
    hook.rerender({ on: true });
    await later(REPORT_DELAY - 1);
    expect(read).not.toHaveBeenCalled();
    expect(hook.result.current).toBeNull();
    await later(1);
    expect(hook.result.current?.map(p => p.label)).toEqual(['1']);
  });

  it('with the Impression margins: none shown until read again with them, the book left as it is', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { book, read } = reading();
    const hook = renderHook(({ print }) => useBookReport(read, book, print), { initialProps: { print: false } });
    await later(REPORT_DELAY);
    expect(hook.result.current).not.toBeNull();
    hook.rerender({ print: true });
    expect(hook.result.current).toBeNull();
    await later(REPORT_DELAY);
    expect(hook.result.current).not.toBeNull();
    expect(book.format.marginProfile).toBe('screen');
  });
});

describe('the print report', () => {
  const show = (report: ReportPage[], o: Partial<PrintReportProps> = {}) => {
    const p: PrintReportProps = {
      report,
      binding: [],
      fix: null,
      onCheck: vi.fn(),
      profile: 'print',
      printMargins: false,
      onPrintMargins: vi.fn(),
      onOpen: vi.fn(),
      ...o,
    };
    render(<PrintReport {...p} />);
    return p;
  };

  it('counts only the pages to check; « Contrôler » / « Contrôlé » on each line, a checked one tinted', async () => {
    const report = await reportOf(pages => {
      pages[1] = thin(pages[1], true);
      pages[3] = thin(pages[3]);
    });
    const p = show(report);
    expect(screen.getByRole('heading', { name: 'Rapport d’impression · 1 page à vérifier' })).toBeTruthy();
    const [checked, open] = screen.getAllByRole('listitem');
    expect(checked.classList.contains('is-checked')).toBe(true);
    expect(within(checked).getByRole('button', { name: 'Contrôlé' }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(within(open).getByRole('button', { name: 'Contrôler' }));
    expect(p.onCheck).toHaveBeenCalledWith(report[1].pageId, report[1].alerts[0].key);
  });

  it('every alert checked: no page to check, the lines still there; nothing to toggle where the book is read', async () => {
    const report = await reportOf(pages => (pages[1] = thin(pages[1], true)));
    show(report, { onCheck: null });
    expect(screen.getByRole('heading', { name: 'Rapport d’impression' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Contrôl/ })).toBeNull();
  });
});
