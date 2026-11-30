// A GIF kept before `GifRef.original` existed (openspec add-image-viewer, decision 11): its standard GIF deduced from
// its link when the provider's links say it (GIPHY's `giphy.gif`; a KLIPY link already a GIF), else null.
import { describe, expect, test } from 'vitest';
import { gifRefOf } from './chat.js';

const kept = (url: string, original?: string | null) => ({
  id: 'x',
  provider: 'GIPHY',
  url,
  w: 200,
  h: 113,
  title: 'chat',
  ...(original === undefined ? {} : { original }),
});

describe('gifRefOf', () => {
  test('an original given stays', () => {
    expect(gifRefOf(kept('https://media2.giphy.com/media/abc/200w.webp', 'https://g.giphy.com/o.gif')).original).toBe(
      'https://g.giphy.com/o.gif',
    );
  });
  test('GIPHY: the standard GIF next to its rendition, missing or null, the query dropped', () => {
    const v1 =
      'https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExcWZ4/3o7aCSPqXE5C6T8tBC/200w.webp?cid=790b7611&ep=v1_gifs_search&rid=200w.webp&ct=g';
    expect(gifRefOf(kept(v1)).original).toBe(
      'https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExcWZ4/3o7aCSPqXE5C6T8tBC/giphy.gif',
    );
    expect(gifRefOf(kept('https://media.giphy.com/media/3o7aCSPqXE5C6T8tBC/200w.gif', null)).original).toBe(
      'https://media.giphy.com/media/3o7aCSPqXE5C6T8tBC/giphy.gif',
    );
  });
  test('KLIPY: a GIF link is its own; a WebP one says nothing', () => {
    const gif = 'https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/xoJHxP6l.gif';
    expect(gifRefOf({ ...kept(gif), provider: 'KLIPY' }).original).toBe(gif);
    expect(gifRefOf({ ...kept(gif.replace('.gif', '.webp')), provider: 'KLIPY' }).original).toBeNull();
    expect(gifRefOf(kept('https://example.com/x.gif')).original).toBeNull();
  });
});
