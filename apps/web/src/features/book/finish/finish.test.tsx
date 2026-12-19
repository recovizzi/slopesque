// @vitest-environment happy-dom
// « Terminer » over a book in memory, on its session alone (openspec add-book-app, book-export « Terminer »,
// « Tout se fabrique dans le panneau »; T-104): the presentation changes the book, its page turn's noise chosen as in
// the Sons tab, without the import; the five outputs with their weights, the chosen one under the list, in its place
// when narrow; a download with its progress, stopped by « Annuler » (nothing saved, no version) or saved with its
// version; the heavy single file said, « Passer en Standard » offered.
import { squareBook } from '@slopesque/book/fixtures';
import { act, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { saveAs } from '../../../lib/save-file';
import type { MadeFile } from '../export';
import { resetLater } from '../memory';
import { outputVersionName, versionNotKept } from './context';
import { SITE_NOTE } from './HtmlOutput';
import { closeFinishes, openFinish, outputRow as row, toOutputs } from './test-support';

const MB = 1024 * 1024;
const made = vi.hoisted(() => ({ next: null as null | ((f: { blob: Blob; name: string }) => void) }));

vi.mock('../preview', async importOriginal => ({
  ...(await importOriginal<typeof import('../preview')>()),
  BookPreview: () => null,
}));
vi.mock('../export', async importOriginal => ({
  ...(await importOriginal<typeof import('../export')>()),
  makeHtml: (ctx: { signal?: AbortSignal; progress?: (d: number, t: number) => void }) =>
    new Promise<MadeFile>((resolve, reject) => {
      ctx.progress?.(2, 8);
      made.next = resolve;
      ctx.signal?.addEventListener('abort', () => reject(new DOMException('stopped', 'AbortError')));
    }),
}));
vi.mock('./weights', () => ({
  useWeigh: () => (q?: 'standard' | 'hd') => ({
    publish: 3 * MB,
    html: q === 'hd' ? 40 * MB : 12 * MB,
    site: 3 * MB,
    epub: 2 * MB,
    pdfScreen: 4 * MB,
    pdfPrint: 9 * MB,
  }),
}));
vi.mock('../../../lib/save-file', () => ({ saveAs: vi.fn() }));
const engine = vi.hoisted(() => ({ fails: false }));
vi.mock('../preview/reader', async importOriginal => ({
  ...(await importOriginal<typeof import('../preview/reader')>()),
  loadReader: () => (engine.fails ? Promise.reject(new Error('no engine')) : new Promise(() => {})),
}));

const toasts = () => useStore.getState().toasts.map(t => t.message);

beforeEach(() => {
  resetLater();
  useStore.setState({ toasts: [] });
  engine.fails = false;
});
afterEach(async () => {
  cleanup();
  await closeFinishes();
  vi.unstubAllGlobals();
  vi.mocked(saveAs).mockClear();
  made.next = null;
});

async function finish() {
  const b = squareBook();
  return { b, ...(await openFinish(b)) };
}

describe('1 · Présentation', () => {
  it('the background and the link’s description change the book', async () => {
    const { win } = await finish();
    await userEvent.click(within(win).getByRole('button', { name: /Uni/ }));
    expect(within(win).getByRole('group', { name: 'Couleur du fond' })).toBeTruthy();
    expect(within(win).queryByRole('slider')).toBeNull();
    await userEvent.click(within(win).getByRole('button', { name: /Neige/ }));
    expect(within(win).getByRole('slider', { name: /flocons/ })).toBeTruthy();
    expect(within(win).queryByRole('group', { name: 'Couleur du fond' })).toBeNull();
    const description = within(win).getByRole('textbox', { name: /Description du lien/ });
    expect(description.getAttribute('placeholder')).toMatch(/^Un livre/);
    await userEvent.type(description, 'Un nuage curieux');
    expect((description as HTMLInputElement).value).toBe('Un nuage curieux');
  });

  it('the page turn’s noise: the Sons tab’s choice, without the import', async () => {
    const { win } = await finish();
    const choice = within(win).getByRole<HTMLSelectElement>('combobox', { name: 'Bruit de page' });
    expect(choice.value).toBe('none');
    const options = within(choice)
      .getAllByRole('option')
      .map(o => o.textContent);
    expect(options).toEqual(['Aucun', 'Froissement (intégré)']);
    await userEvent.selectOptions(choice, 'rustle');
    expect(choice.value).toBe('rustle');
    expect(within(win).getByRole('button', { name: 'Écouter le bruit de page' })).toHaveProperty('disabled', false);
  });

  it('a page turn’s noise that does not play says so', async () => {
    engine.fails = true;
    const { win } = await finish();
    await userEvent.selectOptions(within(win).getByRole('combobox', { name: 'Bruit de page' }), 'rustle');
    await userEvent.click(within(win).getByRole('button', { name: 'Écouter le bruit de page' }));
    await waitFor(() => expect(toasts()).toContain('Ce son ne se lit pas.'));
  });
});

describe('2 · Sorties', () => {
  it('five outputs with their weights; the chosen one opens under the list', async () => {
    const { win } = await finish();
    await toOutputs(win);
    for (const name of [/Publier en ligne/, /HTML/, /EPUB/, /^PDF/, /\.mph/]) expect(row(win, name)).toBeTruthy();
    expect(row(win, /EPUB/).textContent).toContain('2 Mo');
    await userEvent.click(row(win, /HTML/));
    expect(within(win).getByRole('region', { name: /HTML/ })).toBeTruthy();
    expect(row(win, /EPUB/)).toBeTruthy();
  });

  it('narrow: the chosen output takes the list’s place, « Toutes les sorties » brings it back', async () => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      media,
      matches: true,
      addEventListener() {},
      removeEventListener() {},
    }));
    const { win } = await finish();
    await toOutputs(win);
    await userEvent.click(row(win, /EPUB/));
    expect(within(win).queryByRole('button', { name: /HTML/ })).toBeNull();
    await userEvent.click(within(win).getByRole('button', { name: 'Toutes les sorties' }));
    expect(row(win, /HTML/)).toBeTruthy();
  });

  it('a download: its progress, « Annuler » saves nothing; then saved, and the book kept as a version', async () => {
    const { b, win, store } = await finish();
    await toOutputs(win);
    await userEvent.click(row(win, /HTML/));
    const download = within(win).getByRole('button', { name: /Télécharger .*\.html/ });
    await userEvent.click(download);
    expect(await within(win).findByText(/Préparation des pages \(2\/8\)/)).toBeTruthy();
    await userEvent.click(within(win).getByRole('button', { name: 'Annuler' }));
    await waitFor(() => expect(within(win).queryByText(/Préparation des pages/)).toBeNull());
    expect(saveAs).not.toHaveBeenCalled();

    await userEvent.click(download);
    await waitFor(() => expect(made.next).toBeTruthy());
    made.next!({ blob: new Blob(['<!doctype html>']), name: `${b.book.slug}.html` });
    expect(await within(win).findByText(new RegExp(`${b.book.slug}\\.html enregistré`))).toBeTruthy();
    expect(vi.mocked(saveAs).mock.calls[0]![2]).toBe(`${b.book.slug}.html`);
    await waitFor(async () =>
      expect((await store.versions(b.book.id)).some(v => v.origin === 'export' && /^HTML du /.test(v.name))).toBe(true),
    );
  });

  it('a version that could not be kept after a download is said; the file is saved', async () => {
    const { b, win, store } = await finish();
    vi.spyOn(store, 'saveVersion').mockRejectedValue(new Error('full'));
    await toOutputs(win);
    await userEvent.click(row(win, /HTML/));
    await userEvent.click(within(win).getByRole('button', { name: /Télécharger .*\.html/ }));
    await waitFor(() => expect(made.next).toBeTruthy());
    made.next!({ blob: new Blob(['<!doctype html>']), name: `${b.book.slug}.html` });
    expect(await within(win).findByText(new RegExp(`${b.book.slug}\\.html enregistré`))).toBeTruthy();
    await waitFor(() => expect(toasts()).toContain(versionNotKept(outputVersionName('HTML', new Date()))));
  });

  it('the .mph stopped once made: not handed to the browser, no backup date; saved, the date kept', async () => {
    const { b, win, store } = await finish();
    const exported = vi.spyOn(store, 'exportMph');
    let give: (f: { blob: Blob; name: string }) => void = () => {};
    exported.mockImplementationOnce(() => new Promise(resolve => (give = resolve)));
    await toOutputs(win);
    await userEvent.click(row(win, /\.mph/));
    const download = within(win).getByRole('button', { name: /Télécharger .*\.mph/ });
    await userEvent.click(download);
    await waitFor(() => expect(exported).toHaveBeenCalled());
    await userEvent.click(within(win).getByRole('button', { name: 'Annuler' }));
    await act(async () => {
      give({ blob: new Blob(['zip']), name: `${b.book.slug}.mph` });
      await new Promise(r => setTimeout(r));
    });
    expect(saveAs).not.toHaveBeenCalled();
    expect((await store.list())[0]?.backupAt).toBeNull();

    await userEvent.click(download);
    await waitFor(async () => expect((await store.list())[0]?.backupAt).not.toBeNull());
    expect(vi.mocked(saveAs)).toHaveBeenCalledTimes(1);
  });

  it('the single file over 30 Mo is said heavy, « Passer en Standard » offered in HD', async () => {
    const { win } = await finish();
    await toOutputs(win);
    await userEvent.click(row(win, /HTML/));
    expect(within(win).queryByText(/lourd à envoyer/)).toBeNull();
    await userEvent.click(within(win).getByRole('button', { name: /HD · 3072/ }));
    expect(within(win).getByText(/lourd à envoyer/)).toBeTruthy();
    await userEvent.click(within(win).getByRole('button', { name: /Passer en Standard/ }));
    expect(within(win).queryByText(/lourd à envoyer/)).toBeNull();
  });

  it('a download goes on while another output or the presentation is looked at; it stops when the window closes', async () => {
    const { b, win } = await finish();
    await toOutputs(win);
    await userEvent.click(row(win, /HTML/));
    await userEvent.click(within(win).getByRole('button', { name: /Télécharger .*\.html/ }));
    expect(await within(win).findByText(/Préparation des pages \(2\/8\)/)).toBeTruthy();
    const job = made.next;
    await userEvent.click(row(win, /EPUB/));
    await userEvent.click(within(win).getByRole('tab', { name: '1 · Présentation' }));
    await userEvent.click(within(win).getByRole('tab', { name: '2 · Sorties' }));
    await userEvent.click(row(win, /HTML/));
    expect(within(win).getByText(/Préparation des pages \(2\/8\)/)).toBeTruthy();
    expect(within(win).getByRole('button', { name: /Télécharger .*\.html/ })).toHaveProperty('disabled', true);
    job!({ blob: new Blob(['<!doctype html>']), name: `${b.book.slug}.html` });
    expect(await within(win).findByText(new RegExp(`${b.book.slug}\\.html enregistré`))).toBeTruthy();
    expect(saveAs).toHaveBeenCalledTimes(1);

    await userEvent.click(within(win).getByRole('button', { name: /Télécharger .*\.html/ }));
    await waitFor(() => expect(made.next).not.toBe(job));
    const second = made.next;
    await userEvent.click(within(win).getByRole('button', { name: 'Fermer' }));
    second!({ blob: new Blob(['<!doctype html>']), name: `${b.book.slug}.html` });
    await new Promise(r => setTimeout(r, 50));
    expect(saveAs).toHaveBeenCalledTimes(1);
  });

  it('the site archive says it opens only once hosted, not from the file', async () => {
    const { b, win } = await finish();
    await toOutputs(win);
    await userEvent.click(row(win, /HTML/));
    expect(within(win).queryByText(SITE_NOTE)).toBeNull();
    await userEvent.click(within(win).getByRole('button', { name: 'Archive site web' }));
    expect(within(win).getByText(SITE_NOTE)).toBeTruthy();
    expect(within(win).getByRole('button', { name: `Télécharger ${b.book.slug}-site.zip` })).toBeTruthy();
  });
});
