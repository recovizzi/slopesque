import type { MessageView } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import {
  bounds,
  clampPan,
  cover,
  downloadChoices,
  downloadUrl,
  dragAngle,
  fileName,
  fitPicture,
  MARGIN,
  mediaId,
  pan,
  pictureOf,
  rest,
  START,
  step,
  toggleCover,
  turn,
  turnedCanvas,
  upright,
  wheelFactor,
  zoomAt,
  zoomed,
  type View,
} from './model';

const AREA = { w: 600, h: 600 };
const PIC = { w: 1600, h: 900 };
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe('the rest fit', () => {
  test('whole in the box left free, centred in it', () => {
    const f = fitPicture(PIC, AREA, 0);
    const box = { w: AREA.w - 2 * MARGIN.side, h: AREA.h - MARGIN.top - MARGIN.bottom };
    near(f.w, box.w); // wide: its width fills the box
    near(f.h, (box.w * 900) / 1600);
    expect(f.cx).toBe(AREA.w / 2);
    expect(f.cy).toBe(MARGIN.top + box.h / 2);
  });
  test('turned a quarter: its turned size fits (the element keeps its own proportions)', () => {
    const f = fitPicture(PIC, AREA, 1),
      box = AREA.h - MARGIN.top - MARGIN.bottom;
    near(f.w, box); // its width stands upright: the box's height
    near(f.w / f.h, 1600 / 900);
  });
  test('never above its own size', () => {
    const f = fitPicture({ w: 100, h: 50 }, AREA, 0);
    expect([f.w, f.h]).toEqual([100, 50]);
  });
});

describe('zoom', () => {
  const fit = fitPicture(PIC, AREA, 0);
  test('around the pointer: the point under it stays', () => {
    const at = { x: 250, y: 220 };
    const v = zoomAt(START, 2, at, fit, AREA);
    expect(v.scale).toBe(2);
    // the picture's point that was under the pointer, relative to its centre, times the zoom
    const before = { x: at.x - fit.cx, y: at.y - fit.cy };
    near(fit.cx + v.x + before.x * 2, at.x);
    near(fit.cy + v.y + before.y * 2, at.y);
  });
  test('never below the rest size; back at rest, back in place', () => {
    const v = zoomAt(zoomAt(START, 3, { x: 100, y: 100 }, fit, AREA), 0.1, { x: 500, y: 300 }, fit, AREA);
    expect(v).toEqual(START);
  });
  test('one step in and out around its centre, « Recentrer »', () => {
    const v = step(START, 1, fit, AREA);
    expect(v.scale).toBe(1.25);
    near(v.x, 0);
    expect(step(v, -1, fit, AREA).scale).toBe(1);
    expect(rest({ ...v, quarter: 1 })).toEqual({ ...START, quarter: 1 });
    expect(zoomed(v)).toBe(true);
    expect(zoomed(START)).toBe(false);
  });
  test('a pinch (ctrl) counts more than a wheel; lines count as pixels', () => {
    expect(wheelFactor(-100, 0, false)).toBeGreaterThan(1);
    expect(wheelFactor(100, 0, false)).toBeLessThan(1);
    expect(wheelFactor(-10, 0, true)).toBeGreaterThan(wheelFactor(-10, 0, false));
    expect(wheelFactor(-3, 1, false)).toBe(wheelFactor(-48, 0, false));
    expect(wheelFactor(-1e6, 0, false)).toBe(2);
  });
});

describe('pan and cover', () => {
  const fit = fitPicture(PIC, AREA, 0);
  test('zoomed past the area: it covers it, no empty edge', () => {
    const v = pan({ ...START, scale: 4 }, 10_000, -10_000, fit, AREA);
    const b = bounds(fit, 4, 0);
    near(fit.cx + v.x - b.w / 2, 0); // its left edge on the area's
    near(fit.cy + v.y + b.h / 2, AREA.h); // its bottom on the area's
  });
  test('smaller than the area: it stays whole inside', () => {
    const v = clampPan({ ...START, scale: 1.05, x: 1000, y: 0 }, fit, AREA);
    near(fit.cx + v.x + bounds(fit, 1.05, 0).w / 2, AREA.w);
  });
  test('« couvrir » fills the area, centred; a double click again goes back to rest', () => {
    const v = cover(START, fit, AREA);
    const b = bounds(fit, v.scale, 0);
    expect(b.w >= AREA.w - 1e-6 && b.h >= AREA.h - 1e-6).toBe(true);
    near(fit.cx + v.x, AREA.w / 2);
    near(fit.cy + v.y, AREA.h / 2);
    expect(toggleCover(START, fit, AREA)).toEqual(v);
    expect(toggleCover(v, fit, AREA)).toEqual(START);
  });
});

describe('rotation', () => {
  test('a quarter turn each way, the free angle dropped; upright again', () => {
    const v: View = { ...START, free: 17 };
    expect(turn(v, 1, PIC, AREA)).toMatchObject({ quarter: 1, free: 0 });
    expect(turn(START, -1, PIC, AREA).quarter).toBe(3);
    expect(turn({ ...START, quarter: 3 }, 1, PIC, AREA).quarter).toBe(0);
    expect(upright({ ...v, quarter: 2 })).toMatchObject({ quarter: 0, free: 17 - 17 });
  });
  test('a corner dragged round the centre: its angle', () => {
    const c = { x: 0, y: 0 };
    near(dragAngle(c, { x: 10, y: 0 }, { x: 0, y: 10 }), 90); // y down: clockwise
    near(dragAngle(c, { x: 10, y: 0 }, { x: 0, y: -10 }), -90);
    near(dragAngle(c, { x: -10, y: 1 }, { x: -10, y: -1 }), (2 * (Math.atan2(1, 10) * 180)) / Math.PI);
  });
  test('the copy: its canvas turned by its quarter turns', () => {
    expect(turnedCanvas(400, 300, 0)).toEqual({ width: 400, height: 300, angle: 0 });
    expect(turnedCanvas(400, 300, 1)).toEqual({ width: 300, height: 400, angle: Math.PI / 2 });
    expect(turnedCanvas(400, 300, -1)).toEqual({ width: 300, height: 400, angle: (3 * Math.PI) / 2 });
  });
});

describe('the picture and its files', () => {
  const msg = (p: Partial<MessageView>) => ({ id: 1, media: null, preview: null, ...p }) as MessageView;
  const media = {
    kind: 'image',
    src: 'http://s/media/abc',
    full: null,
    animated: false,
    w: 800,
    h: 600,
    gif: null,
    removed: false,
  } as const;
  test('an image, a provider GIF, a preview card; not a sticker, nor what is gone', () => {
    expect(pictureOf(msg({ media }), 'media')).toEqual({
      src: media.src,
      large: media.src,
      size: { w: 800, h: 600 },
      provider: false,
      original: null,
      animated: false,
    });
    expect(pictureOf(msg({ media: { ...media, kind: 'gif', src: 'https://gif/x.gif' } }), 'media')?.provider).toBe(
      true,
    );
    expect(pictureOf(msg({ media: { ...media, kind: 'sticker' } }), 'media')).toBeNull();
    expect(pictureOf(msg({ media: { ...media, removed: true } }), 'media')).toBeNull();
    expect(pictureOf(msg({ media: { ...media, src: null } }), 'media')).toBeNull();
    expect(pictureOf(undefined, 'media')).toBeNull();
    const card = { kind: 'card', url: 'u', site: 's', title: 't', text: null, image: 'http://s/media/p', embed: null };
    expect(pictureOf(msg({ preview: card } as Partial<MessageView>), 'preview')?.large).toBe('http://s/media/p');
    expect(pictureOf(msg({ preview: { ...card, image: null } } as Partial<MessageView>), 'preview')).toBeNull();
  });
  test('the large version when the server gives one (MediaView.full)', () => {
    const full = { ...media, full: 'http://s/media/big' };
    expect(pictureOf(msg({ media: full }), 'media')?.large).toBe('http://s/media/big');
  });
  test('animated as the server says; a provider GIF: its standard GIF for the download', () => {
    expect(pictureOf(msg({ media: { ...media, animated: true } }), 'media')?.animated).toBe(true);
    const gif = {
      id: 'g',
      provider: 'GIPHY',
      url: 'https://g/x.webp',
      w: 1,
      h: 1,
      title: 't',
      original: 'https://g/x.gif',
    };
    const p = pictureOf(msg({ media: { ...media, kind: 'gif', src: gif.url, animated: true, gif } }), 'media')!;
    expect([p.provider, p.original, p.large]).toEqual([true, 'https://g/x.gif', 'https://g/x.webp']);
  });
  test('the download: its choices, the server’s address, the file’s name', () => {
    const ours = { src: 'x', large: 'x', size: null, provider: false, original: null, animated: false };
    expect(downloadChoices(ours).map(c => c.label)).toEqual(['WebP (tel quel)', 'PNG']);
    expect(downloadChoices({ ...ours, animated: true }).map(c => c.as)).toEqual(['webp', 'gif']);
    const provider = { ...ours, provider: true, animated: true };
    expect(downloadChoices({ ...provider, original: 'https://g/x.gif' })).toEqual([{ as: 'gif', label: 'GIF' }]);
    expect(downloadChoices(provider)).toEqual([{ as: 'webp', label: 'WebP (tel quel)' }]);
    expect(downloadUrl('https://s.test/media/abc', 'png')).toBe('https://s.test/media/abc/download?as=png');
    expect(downloadUrl('https://s.test/media/abc.webp', 'webp')).toBe('https://s.test/media/abc/download?as=webp');
    expect(downloadUrl('https://media.giphy.com/x.gif', 'gif')).toBeNull();
    expect(mediaId('https://s.test/media/abc')).toBe('abc');
    expect(fileName('attachment; filename="la-vue.png"', 'abc', 'png')).toBe('la-vue.png');
    expect(fileName(null, 'abc', 'webp')).toBe('slopesque-abc.webp');
  });
});
