// The Paquets de cartes app's rules (openspec: add-decks-app): names, where imported files go, the framing's crop, the
// tidy table, a thrown card.
import { describe, expect, test } from 'vitest';
import { arrow, layout, slide } from './layout';
import { CENTRED, cropOf, dragged, namedCard, newName, placeFiles, placed, zoomed } from './model';

describe('names', () => {
  test('« Atouts de Hugo », numbered after the first', () => {
    expect(newName('trumps', 'Hugo', [])).toBe('Atouts de Hugo');
    expect(newName('back', 'Hugo', ['Dos de Hugo'])).toBe('Dos de Hugo 2');
    expect(newName('back', 'Hugo', ['Dos de Hugo', 'Dos de Hugo 2'])).toBe('Dos de Hugo 3');
  });
  test('the card a file names', () => {
    expect(namedCard('atout-7.png')).toBe(7);
    expect(namedCard('Excuse.jpg')).toBe(0);
    expect(namedCard('photo.jpg')).toBeNull();
    expect(namedCard('IMG_99.jpg')).toBeNull();
  });
});

test('nine files on an empty set: the 7 and the Excuse by name, the others to 1 … 6 and 8', () => {
  const names = ['atout-7.png', 'excuse.jpg', ...Array.from({ length: 7 }, (_, i) => `photo${'abcdefg'[i]}.jpg`)];
  expect(placeFiles(names, [])).toEqual([7, 0, 1, 2, 3, 4, 5, 6, 8]);
  expect(placeFiles(['a.png'], [1, 2])).toEqual([3]); // the cards without a picture first
});

describe('framing', () => {
  const img = { w: 200, h: 100 },
    area = { w: 53, h: 77 };
  test('centred, the picture just covers the card; the crop is its middle', () => {
    const p = placed(img, area, CENTRED);
    expect(p.h).toBeCloseTo(77);
    expect(p.w).toBeCloseTo(154);
    const c = cropOf(img, area, CENTRED);
    expect(c.y).toBe(0);
    expect(c.h).toBeCloseTo(1);
    expect(c.w).toBeCloseTo(53 / 154);
    expect(c.x).toBeCloseTo((1 - 53 / 154) / 2);
  });
  test('a drag moves within the picture, a zoom stays between ×1 and ×3', () => {
    expect(dragged(img, area, CENTRED, 1000, 0).fx).toBe(0); // its left edge at the card's
    expect(dragged(img, area, CENTRED, 0, 50).fy).toBe(0.5); // no overflow upward: stays centred
    expect(zoomed(CENTRED, 9).zoom).toBe(3);
    expect(zoomed(CENTRED, 0.2).zoom).toBe(1);
    expect(cropOf(img, area, zoomed(CENTRED, 2)).h).toBeCloseTo(0.5);
  });
});

describe('the table', () => {
  test('tidy rows, the cards side by side', () => {
    const p = layout(3, 600, 100, 140, false, 26, 400);
    expect(p[1]!.x - p[0]!.x).toBe(128);
    expect(new Set(p.map(x => x.y)).size).toBe(1);
    expect(layout(22, 400, 62, 87, true, 0).every(x => x.r === 0)).toBe(true);
  });
  test('a card thrown slows down, bounces off the rim and stops', () => {
    const p = { x: 280, y: 50, r: 0, z: 1 };
    let s: { x: number; y: number } | null = { x: 30, y: 0 },
      frames = 0,
      bounced = false;
    while (s && frames++ < 500) {
      s = slide(p, s, { x: 300, y: 300 }, -6);
      if (s && s.x < 0) bounced = true;
    }
    expect(bounced).toBe(true);
    expect(s).toBeNull();
    expect(p.x).toBeLessThanOrEqual(300);
    expect(p.r).toBeCloseTo(-6, 0);
  });
  test('the arrows: 16 px, 48 with Maj', () => {
    expect(arrow('ArrowLeft', false)).toEqual([-16, 0]);
    expect(arrow('ArrowDown', true)).toEqual([0, 48]);
    expect(arrow('a', false)).toBeNull();
  });
});
