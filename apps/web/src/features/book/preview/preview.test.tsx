// @vitest-environment happy-dom
// « Voir le livre » (F-101 to F-103b, T-104, T-106, T-109, TS-LEC-19, TS-LEC-25): mounted at its first opening, on the
// page asked; its engine kept and paused while closed, a new one when the book's shape changes, disposed with its
// host; Escape, Ctrl+Entrée and Tab on the book close it on the page shown; « Éditer cette page » gives the page under
// the mouse, else the right one; a page's new picture given to its texture; without WebGL, the pages side by side.
// The engine is a stand-in that says what it was asked (the real one is tried by the end-to-end suite).
import { drawnBook } from '@slopesque/book/fixtures';
import type { Book } from '@slopesque/book';
import type { EngineEvent, EngineOptions, TextureKey } from '@slopesque/book-reader';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetApps, useApps } from '../../apps/testing';
import { BookRenders, type Rasterizer } from '../render';
import { MemoryBooks } from '../storage';
import { BookPreview, type BookPreviewProps } from './BookPreview';
import { Controls, type ControlsProps } from './Controls';
import { loadReader } from './reader';

const engines: FakeEngine[] = [];
let webgl = true;

class FakeEngine {
  readonly calls: string[] = [];
  readonly invalidated: TextureKey[] = [];
  readonly listeners = new Set<(e: EngineEvent) => void>();
  readonly reading = { position: 0 };
  readonly dims: { leaves: number };
  side: 'left' | 'right' = 'right';
  disposed = false;
  constructor(readonly o: EngineOptions) {
    this.dims = { leaves: o.book.sheets + 2 };
    engines.push(this);
  }
  on(l: (e: EngineEvent) => void) {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  }
  emit(e: EngineEvent) {
    act(() => this.listeners.forEach(l => l(e)));
  }
  goTo(p: number) {
    this.reading.position = p;
    this.calls.push(`goTo ${p}`);
  }
  pause = () => void this.calls.push('pause');
  resume = () => void this.calls.push('resume');
  next = () => void this.calls.push('next');
  prev = () => void this.calls.push('prev');
  zoomIn = () => void this.calls.push('zoomIn');
  zoomOut = () => void this.calls.push('zoomOut');
  setBackground = () => void this.calls.push('background');
  invalidate = (k: TextureKey) => void this.invalidated.push(k);
  hit = () => ({ zone: 'page', side: this.side });
  dispose = () => void (this.disposed = true);
}

vi.mock('./reader', () => {
  // made at the first call (the stand-in engine is defined below the hoisted mock), then the same promise
  let reader: Promise<unknown> | null = null;
  const made = async () => ({
    ...(await vi.importActual<typeof import('@slopesque/book-reader')>('@slopesque/book-reader')),
    BookEngine: FakeEngine,
    webgl2Available: () => webgl,
  });
  return { loadReader: () => (reader ??= made()), testMode: () => false };
});

const raster: Rasterizer = {
  still: async (_doc, _blobs, spec) => new Blob([spec.target], { type: spec.type }),
  release: () => {},
};

let n = 0;
async function opened(pages = 8) {
  const made = drawnBook('square', pages);
  const store = MemoryBooks.open(`test-preview-${++n}`);
  await store.create(made);
  const o = await store.open(made.book.id);
  if (!o.ok) throw new Error('not opened');
  return { book: o.book, renders: new BookRenders(store, made.book.id, o.book, raster), made };
}

// the engine's module (three included) read once before the tests: a busy machine takes seconds to import it
beforeAll(() => loadReader().then(() => undefined), 30000);

beforeEach(() => {
  engines.length = 0;
  webgl = true;
  resetApps();
  useApps.setState({ active: 'book' });
});

async function shown(props: Partial<BookPreviewProps> = {}) {
  const { book, renders, made } = await opened();
  const onClose = vi.fn<(id: string | null) => void>();
  const onEdit = vi.fn<(id: string | null) => void>();
  const base: BookPreviewProps = { renders, book, open: true, page: book.pages[5]!.id, onClose, onEdit, ...props };
  const view = render(<BookPreview {...base} />);
  await screen.findByRole('dialog', { name: `Aperçu de « ${book.title} »` });
  const rerender = (p: Partial<BookPreviewProps>) => view.rerender(<BookPreview {...base} {...p} />);
  const page = (slot: number) => book.pages[slot]!.id;
  return { book, renders, made, onClose, onEdit, view, rerender, page };
}

const engine = () => engines.at(-1)!;

describe('« Voir le livre »', () => {
  it('waits for its first opening, then opens on the page’s spread, its engine in the panel’s mode', async () => {
    const { book, renders } = await opened();
    const view = render(
      <BookPreview renders={renders} book={book} open={false} page={null} onClose={() => {}} onEdit={() => {}} />,
    );
    expect(view.container.childElementCount).toBe(0);
    await act(async () =>
      view.rerender(
        <BookPreview
          renders={renders}
          book={book}
          open
          page={book.pages[5]!.id}
          onClose={() => {}}
          onEdit={() => {}}
        />,
      ),
    );
    await waitFor(() => expect(engines).toHaveLength(1));
    expect(engine().o).toMatchObject({ panel: true, arrival: false, test: false });
    expect(engine().calls).toEqual(['resume', 'goTo 3', 'background']);
    expect(screen.getByText('Pages 4–5 / 8')).toBeTruthy();
    expect(document.activeElement?.className).toBe('mph-preview-canvas');
  });

  it('closes on Escape, Ctrl+Entrée or Tab on the book, on the page shown; Tab elsewhere moves on', async () => {
    const { onClose, page } = await shown();
    await waitFor(() => expect(engines).toHaveLength(1));
    engine().emit({ type: 'spread', position: 4, label: '' });
    expect(screen.getByText('Pages 6–7 / 8')).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenLastCalledWith(page(7));
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    expect(onClose).toHaveBeenCalledTimes(2);
    const canvas = document.querySelector<HTMLCanvasElement>('.mph-preview-canvas')!;
    canvas.focus();
    const tab = fireEvent.keyDown(canvas, { key: 'Tab' });
    expect(tab).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(3);
    screen.getByRole('button', { name: 'Page suivante' }).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(onClose).toHaveBeenCalledTimes(3);
    await userEvent.click(screen.getByRole('button', { name: 'Fermer l’aperçu' }));
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it('inset (« Terminer »): in its host’s box, no bar, Escape left alone; it follows the page asked', async () => {
    const { book, renders } = await opened();
    const onClose = vi.fn();
    const props = { renders, book, open: true, inset: true, onClose };
    const view = render(<BookPreview {...props} page={null} />);
    await screen.findByRole('group', { name: `Aperçu de « ${book.title} »` });
    await waitFor(() => expect(engines).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Fermer l’aperçu' })).toBeNull();
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    view.rerender(<BookPreview {...props} page={book.pages[0]!.id} />);
    await waitFor(() => expect(engine().calls.at(-1)).toBe('goTo 0'));
  });

  it('edits the page under the mouse, else the right one', async () => {
    const { onEdit, page } = await shown();
    await waitFor(() => expect(engines).toHaveLength(1));
    await userEvent.click(screen.getByRole('button', { name: 'Éditer cette page' }));
    expect(onEdit).toHaveBeenLastCalledWith(page(5));
    engine().side = 'left';
    fireEvent.pointerMove(document.querySelector('.mph-preview-canvas')!, { clientX: 10, clientY: 10 });
    await userEvent.click(screen.getByRole('button', { name: 'Éditer cette page' }));
    expect(onEdit).toHaveBeenLastCalledWith(page(4));
  });

  it('turns and zooms by its bar; at the ends, the arrows say why they wait', async () => {
    await shown();
    await waitFor(() => expect(engines).toHaveLength(1));
    await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }));
    await userEvent.click(screen.getByRole('button', { name: 'Page précédente' }));
    await userEvent.click(screen.getByRole('button', { name: 'Zoomer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Dézoomer' }));
    expect(engine().calls.slice(-4)).toEqual(['next', 'prev', 'zoomIn', 'zoomOut']);
    engine().emit({ type: 'spread', position: 0, label: '' });
    expect(screen.getByText('Couverture')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Page précédente' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('keeps its engine paused while closed or the app hidden; a new one for a new shape; disposed with its host', async () => {
    const { rerender, book, view } = await shown();
    await waitFor(() => expect(engines).toHaveLength(1));
    const first = engine();
    rerender({ open: false });
    expect(first.calls.at(-1)).toBe('pause');
    expect((document.querySelector('.mph-preview') as HTMLElement).hidden).toBe(true);
    rerender({ open: true, page: book.pages[1]!.id });
    expect(first.calls.slice(-2)).toEqual(['resume', 'goTo 1']);
    expect(engines).toHaveLength(1);
    act(() => useApps.setState({ active: null }));
    expect(first.calls.at(-1)).toBe('pause');
    act(() => useApps.setState({ active: 'book' }));
    expect(first.calls.at(-2)).toBe('resume');
    const longer: Book = {
      ...book,
      pages: [...book.pages.slice(0, -1), ...book.pages.slice(1, 3), book.pages.at(-1)!],
    };
    rerender({ book: longer });
    await waitFor(() => expect(engines).toHaveLength(2));
    expect(first.disposed).toBe(true);
    expect(engine().o.book.sheets).toBe(5);
    view.unmount();
    expect(engine().disposed).toBe(true);
  });

  it('gives a page’s new picture to its texture, and the cover’s to the spine and endpapers', async () => {
    const { renders, made } = await shown();
    await waitFor(() => expect(engines).toHaveLength(1));
    const [cover, , , third] = made.pages;
    const paper = (p: typeof cover) => ({
      ...p!,
      draw: { ...p!.draw, canvas: { ...p!.draw.canvas, background: '#ff0000ff' } },
    });
    renders.edited(paper(third));
    await waitFor(() => expect(engine().invalidated).toEqual(['p3']), { timeout: 3000 });
    renders.edited(paper(cover));
    await waitFor(
      () => expect(engine().invalidated).toEqual(['p3', 'p0', 'spine', 'endpaper-front', 'endpaper-back']),
      {
        timeout: 3000,
      },
    );
  });
});

describe('without WebGL 2', () => {
  it('shows the spread’s pages side by side and says why', async () => {
    webgl = false;
    await shown();
    expect(await screen.findByText('La 3D n’est pas disponible ici : lecture en pages simples.')).toBeTruthy();
    await waitFor(() => expect(document.querySelectorAll('img.mph-preview-flat-page')).toHaveLength(2));
    expect(engines).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Zoomer' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }));
    expect(screen.getByText('Pages 6–7 / 8')).toBeTruthy();
  });
});

describe('its controls', () => {
  const props: ControlsProps = {
    label: 'Pages 2–3 / 8',
    loading: 0.5,
    zoom: true,
    short: false,
    fullscreen: false,
    first: false,
    last: false,
    onPrev: () => {},
    onNext: () => {},
    onZoomIn: () => {},
    onZoomOut: () => {},
    onFullscreen: () => {},
    onEdit: () => {},
    onClose: () => {},
  };
  it('say « Éditer cette page » in words, as an icon in a short pane; a meter while pictures come', () => {
    const view = render(<Controls {...props} sound={<button type="button">Son</button>} />);
    expect(screen.getByRole('button', { name: 'Éditer cette page' }).textContent).toBe('Éditer cette page');
    expect(screen.getByRole('meter', { name: 'Pages en préparation' })).toBeTruthy();
    expect(screen.getByRole('toolbar', { name: 'Lecture' }).textContent).toContain('Son');
    view.rerender(<Controls {...props} short loading={null} fullscreen />);
    expect(screen.getByRole('button', { name: 'Éditer cette page' }).textContent).toBe('');
    expect(screen.queryByRole('meter')).toBeNull();
    expect(screen.getByRole('button', { name: 'Quitter le plein écran' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('a version read: nothing to edit, no « Éditer cette page »', () => {
    const { onEdit: _, ...reading } = props;
    render(<Controls {...reading} />);
    expect(screen.queryByRole('button', { name: 'Éditer cette page' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Fermer l’aperçu' })).toBeTruthy();
  });
});
