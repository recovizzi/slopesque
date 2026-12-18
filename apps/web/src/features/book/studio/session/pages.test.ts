// @vitest-environment happy-dom
// A change asked of a page's editor before it is open there (onEditor, chooseOnPage: a print fix or an alert chosen on
// another page): given to the editor once, the frame after it mounts, however long the page takes to read; never
// when another page was opened first.
import { squareBook } from '@slopesque/book/fixtures';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrawEditorHandle } from '../../../draw/editor';
import { make } from '../../storage/test-support';
import { chooseOnPage, onEditor } from './pages';
import { createStudio, studioCtx } from './state';

async function open() {
  const b = squareBook();
  const { made } = await make('memory');
  const s = createStudio({ store: made.store, book: b.book, writable: true, thumbs: new Map() });
  const [, first, second] = b.book.pages.map(p => p.id);
  s.getState().set({ current: first });
  return { c: studioCtx(s, made.store), s, first, second };
}

const handle = () => ({ select: vi.fn() }) as Pick<DrawEditorHandle, 'select'> as DrawEditorHandle;

describe('a change for the editor of a page not open there yet', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'requestAnimationFrame'] }));
  afterEach(() => void vi.useRealTimers());

  it('is given once, however many changes of the session come before the frame', async () => {
    const { c, s, first } = await open();
    const f = vi.fn();
    onEditor(c, first, f);
    s.getState().set({ editorPage: first, editor: handle() });
    s.getState().set({ selection: [] });
    s.getState().set({ loading: new Set() });
    vi.advanceTimersByTime(50);
    expect(f).toHaveBeenCalledTimes(1);
    s.getState().set({ selection: [] });
    vi.advanceTimersByTime(50);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('waits for a page that takes long to read', async () => {
    const { c, s, first } = await open();
    const ed = handle();
    chooseOnPage(c, first, ['a']);
    vi.advanceTimersByTime(10_000);
    s.getState().set({ editorPage: first, editor: ed });
    vi.advanceTimersByTime(50);
    expect(ed.select).toHaveBeenCalledWith(['a']);
  });

  it('is given at once to an editor already there', async () => {
    const { c, s, first } = await open();
    const ed = handle();
    s.getState().set({ editorPage: first, editor: ed });
    chooseOnPage(c, first, ['a']);
    expect(ed.select).toHaveBeenCalledWith(['a']);
  });

  it('is given up when another page is opened first', async () => {
    const { c, s, first, second } = await open();
    const f = vi.fn();
    onEditor(c, first, f);
    s.getState().set({ current: second });
    s.getState().set({ current: first, editorPage: first, editor: handle() });
    vi.advanceTimersByTime(50);
    expect(f).not.toHaveBeenCalled();
  });
});
