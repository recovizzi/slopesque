// The page list mounted on a book of its own, for its tests: `pageListOf(kit)` gives `show(shape)` (`kit`: the tests'
// fake drawing kit, theirs to import), a thumbnail by its label, the pages' ids.
import { squareBook } from '@slopesque/book/fixtures';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, vi } from 'vitest';
import type { EngineKit } from '../../../draw/editor';
import { MemoryBooks } from '../../storage';
import { openSession, type Live } from '../../session/live';
import { StudioProvider } from '../../session/state';
import { PageList } from './PageList';

type Made = ReturnType<typeof squareBook>;
let n = 0;
const sessions: Live[] = [];

/** The page list's mount, on a drawing kit. */
export const pageListOf = (kit: EngineKit) =>
  async function show(shape: 'column' | 'strip' | 'grid', onGrid = vi.fn(), edit?: (b: Made) => void) {
    const store = MemoryBooks.open(`http://s|pages-${++n}`);
    const b = squareBook();
    edit?.(b);
    await store.create(b);
    const o = await store.open(b.book.id);
    if (!o.ok) throw new Error('not opened');
    const live = openSession({ store, book: o.book, writable: true, thumbs: o.thumbs, kit, delay: 0 });
    sessions.push(live);
    const r = render(
      <StudioProvider value={live.s}>
        <PageList live={live} shape={shape} onGrid={onGrid} onRename={() => {}} say={() => {}} />
      </StudioProvider>,
    );
    // the page open, its spread and its neighbours read
    await waitFor(() => expect(r.container.querySelector('.mph-thumb-loading')).toBeNull());
    return { live, b, onGrid, ...r };
  };

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

/** The thumbnail labelled `label` (C1, 1…, C4). */
export const thumb = (label: string) => screen.getByRole('button', { name: new RegExp(`, ${label}(,|$)`) });
export const ids = (live: Live) => live.s.getState().book.pages.map(p => p.id);
