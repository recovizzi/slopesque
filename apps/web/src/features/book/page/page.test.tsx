// @vitest-environment happy-dom
// The page's host (openspec add-book-app, book-app « L'éditeur de page est le Dessin au profil livre », « Mode texte
// riche », « Ajustement automatique du texte »; T-150, T-157): the Dessin's editor on a page of the book — its marks
// given to the engine, no « Fermer », the page's name top left —; a « Page texte » just added opened straight into its
// main text, in the Texte riche's box, the trail « Page 1 › Texte »; the rich text's plug-in in the book's points and
// look; what the fitting says while the text is written (the size kept, the alert below the book's minimum); the theme
// button, the device's tone, worn by the Texte riche's bar too.
import { BOOK_PAGE_PROFILE, withMainText } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../../app/store';
import type { DrawEditorHandle } from '../../draw/editor';
import { fakeKit } from '../../draw/editor/test/fake-engine';
import { PageHost, type PageHostProps } from './PageHost';
import { fitNote, pageRich, PT_PX, type PageText } from './text';

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {})); // no FontFace in happy-dom
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useStore.getState().setDevice({ glass: 'dark' });
});

function mount(over: Partial<PageHostProps> = {}) {
  const b = squareBook();
  const fake = fakeKit();
  const handle = createRef<DrawEditorHandle>();
  const props: PageHostProps = {
    book: b.book,
    index: 1,
    page: b.pages[1],
    blobs: new Map(),
    past: [],
    kit: fake.kit,
    handle,
    marksShown: true,
    faces: [],
    palette: ['#222222'],
    title: <span>Page 1 ▾</span>,
    writeOnOpen: false,
    onWriting: vi.fn(),
    onChange: vi.fn(),
    onSelection: vi.fn(),
    onImportant: vi.fn(),
    onSaveShortcut: vi.fn(),
    keep: () => Promise.reject(new Error('none')),
    say: vi.fn(),
    ...over,
  };
  render(<PageHost {...props} />);
  return { b, fake, handle, props };
}

describe('the page’s host', () => {
  it('the Dessin’s editor on the page: its marks to the engine, its name top left, no « Fermer »', async () => {
    const { fake, b } = mount();
    await waitFor(() => expect(fake.engines.at(-1)?.hostMarksSet).not.toBeNull());
    const marks = fake.engines.at(-1)!.hostMarksSet!;
    expect(marks.shown).toBe(true);
    expect(new Set(marks.lines.map(l => l.style))).toEqual(new Set(['solid', 'accent']));
    expect(screen.getByText('Page 1 ▾')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Fermer' })).toBeNull();
    expect(fake.engines.at(-1)!.shown?.canvas.width).toBe(b.pages[1].draw.canvas.width);
  });

  it('a « Page texte » just added opens into its main text, in the Texte riche’s box', async () => {
    const b = squareBook();
    const page = withMainText(b.pages[1], b.book.format, 1);
    const onWriting = vi.fn();
    const { handle } = mount({ page, writeOnOpen: true, onWriting });
    await waitFor(() => expect(onWriting).toHaveBeenCalledTimes(1));
    expect(handle.current).not.toBeNull();
    await screen.findByRole('navigation', { name: 'Niveaux' });
    expect(screen.getByText('Texte')).toBeTruthy();
    await waitFor(() => expect(document.querySelector('.draw-rich-box .rt-box')).toBeTruthy());
  });
});

describe('the theme of the page’s editor', () => {
  it('its button switches the device’s tone; the Texte riche’s bar, opened in it, wears the same glass', async () => {
    const b = squareBook();
    const page = withMainText(b.pages[1], b.book.format, 1);
    mount({ page, writeOnOpen: true });
    const root = document.querySelector<HTMLElement>('.draw-editor')!;
    expect(root.dataset.glass).toBe('dark');
    await waitFor(() => expect(document.querySelector('.draw-rich-tools .rt-tools')).toBeTruthy());
    const bar = document.querySelector('.draw-rich-tools .rt-tools')!;
    expect(bar.classList.contains('glass')).toBe(true);
    expect(bar.closest('[data-glass]')).toBe(root);
    await userEvent.click(screen.getByRole('button', { name: 'Interface sombre — passer à la givrée' }));
    expect(useStore.getState().device.glass).toBe('frost');
    expect(root.dataset.glass).toBe('frost');
    await userEvent.click(screen.getByRole('button', { name: 'Interface givrée — passer à la sombre' }));
    expect(useStore.getState().device.glass).toBe('dark');
    expect(root.dataset.glass).toBe('dark');
  });

  it('opens in the tone the device keeps (the Dessin’s)', () => {
    useStore.getState().setDevice({ glass: 'frost' });
    mount();
    expect(document.querySelector<HTMLElement>('.draw-editor')!.dataset.glass).toBe('frost');
  });
});

describe('the rich text’s plug-in', () => {
  it('in the book’s points (300 dpi), its base style the book’s look, its key the layer’s content', () => {
    const b = squareBook();
    const env: PageText = {
      book: b.book,
      look: { font: { kind: 'builtin', key: 'andika' }, size: 18, color: '#222222', leading: 1.3, ptPx: PT_PX },
      hostFonts: [],
      palette: [],
      fonts: [],
      picture: () => null,
      keep: () => Promise.reject(new Error('none')),
      history: () => {},
      say: () => {},
    };
    const rich = pageRich(env, 'Page 3');
    expect(BOOK_PAGE_PROFILE.text.pxPerPt).toBeCloseTo(300 / 72);
    expect(PT_PX).toBe(BOOK_PAGE_PROFILE.text.pxPerPt);
    expect(rich.pageName).toBe('Page 3');
    expect(rich.base).toMatchObject({ font: 'andika', size: 18, colour: '#222222' });
    // a point text made rich: as tall as the book's lines (leading 1.3, 0.6 between paragraphs)
    expect(rich.room?.(1)).toBe(1.3);
    expect(rich.room?.(2)).toBeCloseTo(3.2);
    const page = withMainText(b.pages[1], b.book.format, 1);
    const layer = page.draw.layers.find(l => l.id === page.mainText);
    expect(layer?.kind).toBe('rich');
    if (layer?.kind !== 'rich') return;
    expect(rich.key(layer)).toBe(rich.key({ ...layer }));
    expect(rich.key({ ...layer, w: layer.w + 10 })).not.toBe(rich.key(layer));
  });

  it('the fitting says the size kept, and below the book’s minimum, the alert', () => {
    expect(fitNote(1, 18, 10)).toBeNull();
    expect(fitNote(0.82, 14.8, 10)).toEqual({ scale: 0.82, alert: null });
    expect(fitNote(0.5, 9.04, 10)).toEqual({ scale: 0.5, alert: 'Texte trop petit pour un jeune lecteur (9 pt).' });
    // the reduced size accepted: the text holds, too small still — the alert stays, alone
    expect(fitNote(1, 9, 10)).toEqual({ scale: 1, alert: 'Texte trop petit pour un jeune lecteur (9 pt).' });
    expect(BOOK_PAGE_PROFILE.rich).toBeTruthy();
  });
});
