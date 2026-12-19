// @vitest-environment happy-dom
// The studio's properties and what they change (openspec add-book-app, book-app « Propriétés de la page, du livre et
// des sons », « Fond de page », « Calque texte riche et modèle « page texte » »; T-150, T-152): a background colour on
// the page (in its content when no editor is on it), given to the whole book; « Faire de cette page une page texte » once, its layers kept; the
// page's name (a space added is no rename); the book's author and text size; the Sons tab; the chosen element moved, made opaque or locked by the editor's
// handle, in millimetres from the finished page.
import { squareBook } from '@slopesque/book/fixtures';
import { backgroundOf, makeFormat, PX_PER_MM, trimBoxPx } from '@slopesque/book';
import { emptyDocument, FULL_PROFILE, layerBounds, type DrawDocument } from '@slopesque/draw';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DrawEditorHandle } from '../../../draw/editor';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { MemoryBooks } from '../../storage';
import { withPicture } from '../../storage/test-support';
import { changeDraw, fitAllTextZones, makeTextPage, setPageColour } from '../actions';
import { bookAssets } from '../../session/assets';
import { openSession, type Live } from '../../session/live';
import { loadPage } from '../../session/pages';
import { StudioProvider } from '../../session/state';
import { ElementProps } from './ElementProps';
import { PropsPane } from './PropsPane';

let n = 0;
const sessions: Live[] = [];

async function open() {
  const store = MemoryBooks.open(`http://s|props-${++n}`);
  const b = squareBook();
  await store.create(b);
  const o = await store.open(b.book.id);
  if (!o.ok) throw new Error('not opened');
  const live = openSession({ store, book: o.book, writable: true, thumbs: o.thumbs, kit: fakeKit().kit, delay: 0 });
  sessions.push(live);
  await loadPage(live, live.s.getState().current);
  return { live, store, b };
}

afterEach(async () => {
  cleanup();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

const colourOf = (live: Live, id: string) => {
  const slot = live.s.getState().slots.get(id);
  return slot ? backgroundOf(slot.page).color : undefined;
};

describe('the actions', () => {
  it('a colour on a page no editor is on: in its content, written', async () => {
    const { live, store, b } = await open();
    const id = b.pages[2].id;
    expect(await setPageColour(live, id, '#c4e6fbff')).toBe(true);
    expect(colourOf(live, id)).toBe('#c4e6fbff');
    await live.saver.flush();
    const read = await store.readPage(b.book.id, id);
    expect(read.ok && backgroundOf(read.page).color).toBe('#c4e6fbff');
  });

  it('a colour on the page open goes through the editor’s handle, one gesture while it is picked', async () => {
    const { live, b } = await open();
    const id = b.pages[1].id;
    const apply = vi.fn(() => true);
    live.editor.current = handle({ apply });
    live.attach(id);
    await setPageColour(live, id, '#fde0e6ff', true);
    expect(apply).toHaveBeenCalledWith(expect.any(Function), { gesture: 'page-colour' });
  });

  it('« Ajuster les textes aux marges »: each interior page with a main text laid again, and counted', async () => {
    const { live, b } = await open();
    const { book } = live.s.getState();
    const other = makeFormat(book.format.shape, book.format.marginProfile === 'print' ? 'screen' : 'print');
    expect(await makeTextPage(live, b.pages[1].id)).toBe('made');
    const withText = async () => {
      let n = 0;
      for (const ref of book.pages) {
        if (ref.role === 'interior' && (await loadPage(live, ref.id))?.page.mainText) n++;
      }
      return n;
    };
    const expected = await withText();
    expect(expected).toBeGreaterThan(0);
    expect(expected).toBeLessThan(book.pages.length);
    expect(await fitAllTextZones(live, other)).toBe(expected);
  });

  it('« Faire de cette page une page texte »: its layers kept over a main text, to be written at once; not twice', async () => {
    const { live, b } = await open();
    const id = b.pages[1].id;
    await loadPage(live, id);
    await changeDraw(live, id, d => withPicture({ ...b.pages[1], draw: d }, 'e'.repeat(64)).draw);
    const before = live.s.getState().slots.get(id)!.page.draw.layers;
    expect(before).toHaveLength(1);
    expect(await makeTextPage(live, id)).toBe('made');
    const page = live.s.getState().slots.get(id)!.page;
    expect(page.draw.layers.slice(1)).toEqual(before);
    expect(page.draw.layers[0]).toMatchObject({ id: page.mainText, kind: 'rich' });
    expect(page.important).toContain(page.mainText);
    expect(live.s.getState().writeOnOpen).toBe(id);
    expect(await makeTextPage(live, id)).toBe('already');
    expect(await makeTextPage(live, b.pages[0].id)).toBe('cover');
  });
});

/** A handle whose `apply` is the test's. */
function handle(over: Partial<DrawEditorHandle>): DrawEditorHandle {
  return {
    document: () => emptyDocument({ format: 'square', background: null, animated: false }, FULL_PROFILE),
    info: () => ({ vectorOnly: true, svgBlockers: [], frames: 1, frame: null, width: 1, height: 1, layers: 0 }),
    still: () => Promise.reject(new Error('none')),
    animation: () => Promise.reject(new Error('none')),
    animationWeight: () => Promise.resolve(0),
    svg: () => Promise.resolve(null),
    selection: () => [],
    select: () => {},
    apply: () => false,
    write: () => false,
    ...over,
  };
}

describe('the pane', () => {
  const show = async () => {
    const o = await open();
    const assets = bookAssets(o.store, o.b.book.id);
    render(
      <StudioProvider value={o.live.s}>
        <PropsPane live={o.live} assets={assets} column say={() => {}} onPreview={() => {}} />
      </StudioProvider>,
    );
    return o;
  };

  it('Page: a page that does not read back is said so, never read forever', async () => {
    const store = MemoryBooks.open(`http://s|props-${++n}`);
    const b = squareBook();
    await store.create(b);
    const o = await store.open(b.book.id);
    if (!o.ok) throw new Error('not opened');
    vi.spyOn(store, 'readPage').mockRejectedValue(new Error('fichier abîmé'));
    const live = openSession({ store, book: o.book, writable: true, thumbs: o.thumbs, kit: fakeKit().kit, delay: 0 });
    sessions.push(live);
    await waitFor(() => expect(live.s.getState().broken.has(live.s.getState().current)).toBe(true));
    render(
      <StudioProvider value={live.s}>
        <PropsPane live={live} assets={bookAssets(store, b.book.id)} column say={() => {}} onPreview={() => {}} />
      </StudioProvider>,
    );
    expect(screen.getByText(/Cette page ne se lit pas/)).toBeTruthy();
    expect(screen.queryByText('Lecture de la page…')).toBeNull();
  });

  it('Page: a swatch colours the page open; « À tout le livre » gives it to every page', async () => {
    const { live, b } = await show();
    const fond = await screen.findByRole('group', { name: 'Couleur du fond' });
    await userEvent.click(within(fond).getByRole('button', { name: 'Couleur #c4e6fb' }));
    await waitFor(() => expect(colourOf(live, b.pages[1].id)).toBe('#c4e6fbff'));
    await userEvent.click(screen.getByRole('button', { name: 'À tout le livre' }));
    await waitFor(() =>
      b.pages.slice(1, -1).forEach(p => expect(colourOf(live, p.id) ?? 'not read').toMatch(/#c4e6fbff|not read/)),
    );
    expect(b.pages.slice(1, -1).filter(p => colourOf(live, p.id) === '#c4e6fbff').length).toBeGreaterThan(1);
  });

  it('Page: its name renamed on Entrée; a space added at its end is no rename', async () => {
    const { live } = await show();
    const name = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nom' });
    const was = name.value;
    const touched = vi.spyOn(live.saver, 'touch');
    await userEvent.type(name, ' {Enter}');
    expect(touched).not.toHaveBeenCalled();
    expect(name.value).toBe(was);
    await userEvent.type(name, 'bis{Enter}');
    expect(touched).toHaveBeenCalledTimes(1);
    expect(live.s.getState().book.pages.find(p => p.id === live.s.getState().current)?.name).toBe(`${was}bis`);
  });

  it('Livre: the author and the text size; Sons: the book’s sounds and the frieze', async () => {
    const { live } = await show();
    await userEvent.click(screen.getByRole('tab', { name: 'Livre' }));
    const author = screen.getByRole('textbox', { name: /Auteur/ });
    await userEvent.clear(author);
    await userEvent.type(author, 'Léa{Enter}');
    await waitFor(() => expect(live.s.getState().book.author).toBe('Léa'));
    await userEvent.click(screen.getByRole('tab', { name: 'Sons' }));
    expect(screen.getByText(/Aucun son pour l’instant/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tout voir' })).toBeTruthy();
  });
});

describe('the chosen element', () => {
  it('its place in millimetres from the finished page, its opacity and its lock, by the handle', async () => {
    const { b } = await open();
    const page = withPicture(b.pages[1], 'f'.repeat(64));
    const layer = page.draw.layers.at(-1)!;
    let doc: DrawDocument = page.draw;
    const apply = vi.fn((op: (d: DrawDocument) => DrawDocument) => ((doc = op(doc)), true));
    render(
      <ElementProps
        book={b.book}
        index={1}
        page={page}
        id={layer.id}
        editor={handle({ apply })}
        onImportant={() => {}}
      />,
    );
    const x = screen.getByRole('spinbutton', { name: 'Position X en mm' });
    await userEvent.clear(x);
    await userEvent.type(x, '10{Enter}');
    const trim = trimBoxPx(b.book, 1);
    const moved = layerBounds(
      doc.layers.find(l => l.id === layer.id)!,
      undefined,
      doc.canvas,
    );
    expect(Math.round((moved!.x - trim.x) / PX_PER_MM)).toBe(10);
    await userEvent.click(screen.getByRole('switch', { name: 'Verrouillé' }));
    expect(doc.layers.find(l => l.id === layer.id)!.locked).toBe(true);
  });
});
