// The print alerts marked « Contrôlé » (F-097e, R3-07): a key names one alert by what it measures, rounded (dpi to the
// ten below, sides, a stroke to 0.05 pt, a size to the half point; a book's line by its interior pages); a checked
// alert stays listed and is never counted; a defect that changes comes back unchecked; a key goes with its layer, and
// is kept by the page, the book and the `.mph`; a book or a page kept before the mark reads with none.
import { describe, expect, it } from 'vitest';
import { createBook } from '../create.js';
import { perfectBook } from '../fixtures.js';
import { loadBook, loadPage } from '../load.js';
import { MPH_VERSION, readMph } from '../mph.js';
import { pageIssues, repairPage } from '../page-rules.js';
import { insertBlank } from '../structure.js';
import { json } from '../test-support.js';
import { bookAlerts } from './book.js';
import { printAlertCounts, printCheck } from './check.js';
import { dpiKey, keptKeys, sidesKey, sizeKey, strokeKey, toggleKey } from './keys.js';
import { ASSET, bookIn, image, pageAt, rich, withAsset, withLayers } from './test-support.js';

const screen = bookIn('screen');
const p = pageAt(1);
/** The page with an image printed at `dpi` (its layer id kept from one call to the next). */
const photo = image(p, 2550, 111, 111);
const at = (dpi: number, checked: string[] = []) => {
  const l = { ...photo, t: { ...photo.t, scaleX: 300 / dpi, scaleY: 300 / dpi } };
  return { ...withAsset(withLayers(p, l), 2550), checked };
};
const resolution = (page: ReturnType<typeof at>) => printCheck(page, screen).filter(a => a.rule === 'resolution');

describe('the keys', () => {
  it('round what they measure', () => {
    expect(dpiKey(247.9)).toBe('240');
    expect(dpiKey(240)).toBe('240');
    expect(dpiKey(239.99)).toBe('230');
    expect(strokeKey(0.21)).toBe('0.20');
    expect(strokeKey(0.124)).toBe('0.10');
    expect(sizeKey(9.74)).toBe('9.5');
    expect(sizeKey(8)).toBe('8');
    expect(sidesKey(['left', 'top'])).toBe('top+left');
    expect(sidesKey([])).toBe('-');
  });

  it('name the rule, the measure and the layer', () => {
    const [a] = resolution(at(240));
    expect(a.key).toBe(`resolution:240:${photo.id}`);
    expect(a.checked).toBe(false);
    const text = rich(p, 30, 3 + 2, 100, 30);
    const [safe] = printCheck(withLayers(p, text), screen);
    expect(safe.key).toBe(`safe:top:${text.id}`);
  });

  it('toggle, each key once', () => {
    expect(toggleKey([], 'a')).toEqual(['a']);
    expect(toggleKey(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('a checked alert', () => {
  it('stays listed, marked, and is never counted', () => {
    const key = resolution(at(240))[0].key;
    const [a] = resolution(at(240, [key]));
    expect(a).toMatchObject({ key, checked: true, level: 'warn' });
    expect(printAlertCounts(printCheck(at(240), screen))).toEqual({ warn: 1, danger: 0 });
    expect(printAlertCounts(printCheck(at(240, [key]), screen))).toEqual({ warn: 0, danger: 0 });
  });

  it('comes back unchecked when its defect changes, checked again when it is as it was', () => {
    const key = resolution(at(240))[0].key;
    expect(resolution(at(245, [key]))[0].checked).toBe(true); // the same ten
    const worse = resolution(at(180, [key]));
    expect(worse).toMatchObject([{ checked: false, level: 'danger' }]);
    expect(printAlertCounts(worse)).toEqual({ warn: 0, danger: 1 });
    expect(resolution(at(240, [key]))[0].checked).toBe(true);
  });

  it('goes with its layer, never otherwise', () => {
    const page = at(240, [`resolution:240:${photo.id}`, `resolution:180:${photo.id}`, 'safe:top:gone']);
    expect(keptKeys(page.checked, [photo.id])).toEqual(page.checked.slice(0, 2));
    expect(pageIssues(page, screen)).toContain('checked: a key of no layer, or twice');
    expect(repairPage(page).checked).toEqual(page.checked.slice(0, 2));
  });
});

describe('the book’s lines', () => {
  it('are keyed by the interior pages: checked at 24, back at 26', () => {
    const thin = perfectBook(24).book;
    const [line] = bookAlerts(thin);
    expect(line).toMatchObject({ key: 'thin:24', rule: 'thin', checked: false });
    const checked = { ...thin, checked: [line.key] };
    expect(bookAlerts(checked)[0].checked).toBe(true);
    const more = insertBlank(insertBlank(checked, 1).book, 1).book;
    expect(bookAlerts(more)).toMatchObject([{ key: 'thin:26', checked: false }]);
  });
});

describe('kept with the book', () => {
  it('a book and a page kept before the mark read with none', () => {
    const { book, pages } = createBook({ title: 'Avant', author: 'Léa', shape: 'square' });
    const { checked: _b, ...oldBook } = json(book);
    const { checked: _p, ...oldPage } = json(pages[1]);
    const b = loadBook(oldBook);
    expect(b.ok && b.value.checked).toEqual([]);
    const pg = loadPage(oldPage, book);
    expect(pg.ok && pg.value.checked).toEqual([]);
  });

  it('the `.mph` keeps both', () => {
    const { book, pages } = createBook({ title: 'Gardé', author: 'Léa', shape: 'square' });
    const page = { ...withAsset(withLayers(pages[1], photo), 2550), checked: [`resolution:240:${photo.id}`] };
    const kept = { ...book, checked: ['sheets:12'] };
    const all = pages.map((x, i) => (i === 1 ? page : x));
    const byId = new Map(all.map(x => [x.id, json(x)]));
    const r = readMph(
      {
        info: { mphVersion: MPH_VERSION, extensionVersion: '0.3.0' },
        book: json(kept),
        page: id => byId.get(id),
        assets: new Set([ASSET]),
      },
      { id: book.id, now: new Date('2026-12-20T08:00:00.000Z') },
    );
    if (!r.ok) throw new Error(r.issues.join());
    expect(r.book.checked).toEqual(['sheets:12']);
    expect(r.pages[1].checked).toEqual(page.checked);
  });
});
