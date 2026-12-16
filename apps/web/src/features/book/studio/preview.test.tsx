// @vitest-environment happy-dom
// « Voir le livre » in the studio (F-101, F-102, F-103, F-123; TS-LEC-19): the bar's button, Ctrl+Entrée and Tab on
// the page open it on the page open, Tab on a control does not; closing comes back on the page shown, « Éditer cette
// page » on the page aimed at; the newest thumbnails and the book's sounds given; « Ouvrir en lecture » of a version
// shows that version, read only, and its window comes back after; a page changed is told to the render pipeline. The
// preview itself is a stand-in (preview/preview.test.tsx tries the real one).
import { squareBook } from '@slopesque/book/fixtures';
import { setBackground } from '@slopesque/draw';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameLayout } from '../../../design';
import { fakeKit } from '../../draw/editor/test/fake-engine';
import { resetLater } from '../memory';
import type { BookPreviewProps } from '../preview';
import { MemoryBooks, type BookStore } from '../storage';
import { feedRenders } from './session/renders';
import { createStudio } from './session/state';
import { Studio } from './Studio';
import { thumbsCaughtUp } from './test-support';

const shown: BookPreviewProps[] = [];

vi.mock('../preview', async importOriginal => ({
  ...(await importOriginal<typeof import('../preview')>()),
  BookPreview: (p: BookPreviewProps) => {
    shown.push(p);
    if (!p.open) return null;
    const last = p.book.pages.at(-2)!.id;
    return (
      <div role="dialog" aria-label={`Aperçu de « ${p.book.title} »`} data-page={p.page ?? ''}>
        {p.onEdit && (
          <button type="button" onClick={() => p.onEdit?.(last)}>
            Éditer cette page
          </button>
        )}
        <button type="button" onClick={() => p.onClose(p.book.pages[1].id)}>
          Fermer l’aperçu
        </button>
      </div>
    );
  },
}));

const WIDE: FrameLayout = { width: 'wide', low: false };
let store: BookStore,
  n = 0;

beforeEach(() => {
  resetLater();
  shown.length = 0;
});
afterEach(() => cleanup());

async function show() {
  const b = squareBook();
  store = MemoryBooks.open(`http://s|studio-preview-${++n}`);
  await store.create(b);
  render(<Studio store={store} id={b.book.id} onBack={() => {}} kit={() => fakeKit().kit} layout={WIDE} />);
  await screen.findByRole('navigation', { name: 'Pages' });
  await thumbsCaughtUp();
  return b;
}

const navLabel = () => screen.getByTitle('Toutes les pages').textContent;
const preview = () => screen.queryByRole('dialog', { name: /^Aperçu de/ });
const bar = () => screen.getByRole('region', { name: 'Ma Petite Histoire' });

describe('« Voir le livre »', () => {
  it('opens on the page open from the bar; closing comes back on the page shown', async () => {
    const b = await show();
    await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }));
    await userEvent.click(within(bar()).getAllByRole('button', { name: /Voir le livre/ })[0]!);
    expect(preview()?.getAttribute('data-page')).toBe(b.book.pages[2].id);
    const last = shown.at(-1)!;
    expect(last.thumbs).toBeInstanceOf(Map);
    expect(typeof last.sound).toBe('function');
    await userEvent.click(screen.getByRole('button', { name: 'Fermer l’aperçu' }));
    expect(preview()).toBeNull();
    expect(navLabel()).toBe('Page 1 / 4');
  });

  it('is the bar’s button alone: the page’s editor has no second one (R1-02)', async () => {
    await show();
    await waitFor(() => {
      if (!document.querySelector('.mph-editor-pane .draw-editor')) throw new Error('no editor yet');
    });
    expect(screen.getAllByRole('button', { name: /Voir le livre/ })).toHaveLength(1);
    expect(within(bar()).getAllByRole('button', { name: /Voir le livre/ })).toHaveLength(1);
  });

  it('Ctrl+Entrée opens it; « Éditer cette page » comes back on the page aimed at', async () => {
    await show();
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    expect(preview()?.getAttribute('data-page')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Éditer cette page' }));
    expect(preview()).toBeNull();
    expect(navLabel()).toBe('Page 4 / 4');
  });

  it('Tab opens it with the focus on the page, never on a control', async () => {
    await show();
    const page = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('.mph-editor-pane .draw-editor');
      if (!el) throw new Error('no editor yet');
      return el;
    });
    const button = within(bar()).getAllByRole('button', { name: /Voir le livre/ })[0]!;
    fireEvent.keyDown(button, { key: 'Tab' });
    expect(preview()).toBeNull();
    fireEvent.keyDown(page, { key: 'Tab', shiftKey: true });
    expect(preview()).toBeNull();
    fireEvent.keyDown(page, { key: 'Tab' });
    expect(preview()).toBeTruthy();
  });

  it('« Ouvrir en lecture » shows a version read only, then its window again', async () => {
    const b = await show();
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    const save = await screen.findByRole('dialog', { name: /Enregistrer une version/ });
    await userEvent.type(within(save).getByRole('textbox'), 'Première{Enter}');
    await waitFor(async () => expect(await store.versions(b.book.id)).toHaveLength(1));
    await userEvent.click(screen.getByRole('button', { name: /^Versions/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Toutes les versions…' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ouvrir en lecture : Première' }));
    const reading = await screen.findByRole('dialog', { name: `Aperçu de « ${b.book.title} »` });
    expect(within(reading).queryByRole('button', { name: 'Éditer cette page' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: /^Versions de/ })).toBeNull();
    await userEvent.click(within(reading).getByRole('button', { name: 'Fermer l’aperçu' }));
    expect(await screen.findByRole('dialog', { name: /^Versions de/ })).toBeTruthy();
  });
});

describe('the pages told to the render pipeline', () => {
  it('a page whose drawing changed, with its pictures; a page read or saved is no change', () => {
    const b = squareBook();
    const s = createStudio({
      store: MemoryBooks.open('http://s|feed'),
      book: b.book,
      writable: true,
      thumbs: new Map(),
    });
    const edited = vi.fn();
    const stop = feedRenders(s, { edited });
    const page = b.pages[1];
    const blobs = new Map([['a'.repeat(64), new Blob(['x'])]]);
    const slot = { page, blobs, past: [], dirty: false };
    s.getState().set({ slots: new Map([[page.id, slot]]) });
    s.getState().set({ slots: new Map([[page.id, { ...slot, page: { ...page, contentHash: 'b'.repeat(64) } }]]) });
    expect(edited).not.toHaveBeenCalled();
    const draw = setBackground(page.draw, '#123456ff');
    s.getState().set({ slots: new Map([[page.id, { ...slot, page: { ...page, draw } }]]) });
    expect(edited).toHaveBeenCalledWith({ ...page, draw }, blobs);
    stop();
    s.getState().set({ slots: new Map() });
    expect(edited).toHaveBeenCalledTimes(1);
  });
});
