// @vitest-environment happy-dom
// The print report of the whole book (F-192, F-097d, F-097e): the pages with alerts in the book's order, by label and
// name, a page that does not read said apart,
// never taken for clean; a page whose alerts are all checked listed, not counted; the report's
// heading counts only the pages still to check, each line with « Contrôler » / « Contrôlé ».
import { bookReport, pagesToCheck, printCheck, type BookReport, type Page } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { addLayer, FULL_PROFILE, makeShape } from '@slopesque/draw';
import { act, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrintReport, type PrintReportProps } from '../finish/PrintReport';
import { REPORT_DELAY, toCheckWords, uncheckedWords, useBookReport } from './report';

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
  it('its pages with alerts in order, by label and name; a page that does not read said apart, not clean', async () => {
    const report = await reportOf(pages => [1, 3, 4].forEach(i => (pages[i] = thin(pages[i]))), [4]);
    expect(report.pages.map(r => [r.label, r.name])).toEqual([
      ['1', 'Page 1'],
      ['3', 'Page 3'],
    ]);
    expect(report.unread).toEqual([squareBook().book.pages[4].id]);
    expect(pagesToCheck(report.pages)).toBe(2);
    expect(toCheckWords(2)).toBe('2 pages à vérifier');
    expect(uncheckedWords(1)).toBe('1 page n’a pas pu être contrôlée.');
    expect(uncheckedWords(3)).toBe('3 pages n’ont pas pu être contrôlées.');
  });

  it('a page whose alerts are all checked is listed, not counted', async () => {
    const report = await reportOf(pages => {
      pages[1] = thin(pages[1], true);
      pages[3] = thin(pages[3]);
    });
    expect(report.pages).toHaveLength(2);
    expect(report.pages[0].alerts[0].checked).toBe(true);
    expect(pagesToCheck(report.pages)).toBe(1);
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
    expect(hook.result.current?.pages.map(p => p.label)).toEqual(['1']);
  });

  it('pages that do not read are said unread, never an empty clean report', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { book } = reading();
    const hook = renderHook(() => useBookReport(async () => null, book, false));
    await later(REPORT_DELAY);
    expect(hook.result.current?.pages).toEqual([]);
    expect(hook.result.current?.unread).toEqual(book.pages.map(p => p.id));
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
  const show = (report: BookReport, o: Partial<PrintReportProps> = {}) => {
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
    expect(p.onCheck).toHaveBeenCalledWith(report.pages[1].pageId, report.pages[1].alerts[0].key);
  });

  it('unread pages: said, and never « Rien à signaler »', () => {
    show({ pages: [], unread: ['p1', 'p2'] });
    expect(screen.getByText('2 pages n’ont pas pu être contrôlées.')).toBeTruthy();
    expect(screen.queryByText(/Rien à signaler/)).toBeNull();
  });

  it('every alert checked: no page to check, the lines still there; nothing to toggle where the book is read', async () => {
    const report = await reportOf(pages => (pages[1] = thin(pages[1], true)));
    show(report, { onCheck: null });
    expect(screen.getByRole('heading', { name: 'Rapport d’impression' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Contrôl/ })).toBeNull();
  });
});
