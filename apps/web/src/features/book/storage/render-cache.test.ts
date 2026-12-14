// The render cache on the device (spec T-150), the same tests for the three trees: a picture kept by what, target and
// key, the older one of the same thing replaced, nothing written where the book is not open with its lock, nothing in
// a `.mph`, the pictures of a page gone swept.
import { describe, expect, it } from 'vitest';
import { readRenderName, renderName } from './render-cache';
import { KINDS, make, newBook } from './test-support';

const K1 = '1'.repeat(64),
  K2 = '2'.repeat(64);
const webp = (text: string) => new Blob([text], { type: 'image/webp' });
const ref = (what: string, key: string, target = 'screen') => ({ what, target, key, type: 'image/webp' });

describe('the names of the render cache', () => {
  it('names a picture by what, target, key and type, and reads them back', () => {
    const n = renderName('spine', 'screen-low', K1, 'image/webp');
    expect(n).toBe(`spine.screen-low.${K1}.webp`);
    expect(readRenderName(n ?? '')).toEqual({ what: 'spine', target: 'screen-low', key: K1, type: 'image/webp' });
    expect(renderName('a/b', 'screen', K1, 'image/webp')).toBeNull();
    expect(renderName('spine', 'screen', 'nope', 'image/webp')).toBeNull();
    expect(renderName('spine', 'screen', K1, 'image/gif')).toBeNull();
    expect(readRenderName('book.json')).toBeNull();
  });
});

describe.each(KINDS)('the render cache in %s', kind => {
  it('keeps a picture where the book is open, replaces the older one, counts its weight', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const page = b.pages[1].id;
    expect(await made.store.renders.read(b.book.id, ref(page, K1))).toBeNull();
    expect(await made.store.renders.write(b.book.id, ref(page, K1), webp('one'))).toBe(true);
    const got = await made.store.renders.read(b.book.id, ref(page, K1));
    expect(got?.type).toBe('image/webp');
    expect(await got?.text()).toBe('one');
    const before = await made.store.bytes(b.book.id);
    await made.store.renders.write(b.book.id, ref(page, K2), webp('two!'));
    expect(await made.store.renders.read(b.book.id, ref(page, K1))).toBeNull();
    expect(await (await made.store.renders.read(b.book.id, ref(page, K2)))?.text()).toBe('two!');
    expect(await made.store.bytes(b.book.id)).toBe(before + 1);
    // another target of the same page is another picture
    await made.store.renders.write(b.book.id, ref(page, K1, 'screen-low'), webp('low'));
    expect(await made.store.renders.read(b.book.id, ref(page, K2))).not.toBeNull();
  });

  it('writes nothing where the book is not open here with its lock', async () => {
    const { made, locks } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    expect(await made.store.renders.write(b.book.id, ref('spine', K1), webp('x'))).toBe(false);
    const { made: other } = await make(kind, { scope: made.scope, opfs: made.opfs, locks });
    await made.store.open(b.book.id);
    if (kind !== 'memory') {
      const second = await other.store.open(b.book.id);
      expect(second).toMatchObject({ ok: true, writable: false });
      expect(await other.store.renders.write(b.book.id, ref('spine', K1), webp('x'))).toBe(false);
    }
  });

  it('is never in a .mph; the pictures of a page gone are swept', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const page = b.pages[1].id;
    await made.store.renders.write(b.book.id, ref(page, K1), webp('kept'));
    await made.store.renders.write(b.book.id, ref('01JGONEPAGE0000000000000000', K1), webp('gone'));
    const mph = await made.store.exportMph(b.book.id);
    expect(await mph.blob.text()).not.toContain('render-cache');
    expect(await made.store.sweep(b.book.id)).toBeGreaterThan(0);
    expect(await made.store.renders.read(b.book.id, ref(page, K1))).not.toBeNull();
    expect(await made.store.renders.read(b.book.id, ref('01JGONEPAGE0000000000000000', K1))).toBeNull();
  });
});
