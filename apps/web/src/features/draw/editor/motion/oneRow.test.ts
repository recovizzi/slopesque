// @vitest-environment happy-dom
// The banner on one row (oneRow.ts): a row's width on one row (its items, gaps, padding and borders, even wrapped),
// and « too wide » only for the content it was measured for.
import { afterEach, describe, expect, test } from 'vitest';
import { rowWidth, tooWide } from './oneRow';

afterEach(() => document.body.replaceChildren());

function row(widths: number[]) {
  const r = document.body.appendChild(Object.assign(document.createElement('div'), {}));
  Object.assign(r.style, { display: 'flex', columnGap: '8px', padding: '0 6px', border: '1px solid' });
  for (const w of widths) {
    const item = r.appendChild(document.createElement('span'));
    item.getBoundingClientRect = () => DOMRect.fromRect({ width: w, height: 20 });
  }
  return r;
}

describe('the banner on one row', () => {
  test('a row is its items, its gaps, its padding and borders', () => {
    expect(rowWidth(row([100, 60, 40]))).toBe(200 + 2 * 8 + 12 + 2);
    expect(rowWidth(row([]))).toBe(14);
  });

  test('too wide once measured wider than its room, for this content only', () => {
    const fit = { room: 400, need: 420, key: 'a' };
    expect(tooWide(fit, 'a')).toBe(true);
    expect(tooWide(fit, 'b')).toBe(false); // another content: shown full, measured again
    expect(tooWide({ ...fit, need: 400 }, 'a')).toBe(false);
    expect(tooWide({ ...fit, room: null }, 'a')).toBe(false);
  });
});
