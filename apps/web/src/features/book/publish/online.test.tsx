// @vitest-environment happy-dom
// A book online in « Terminer » (book-publish « Partager après la publication », « Mes livres en ligne », « Prolonger,
// republier, publier de nouveau », « Retirer un livre », « État de publication d'un projet »): its address read only,
// copied, opened, as a QR code, sent to the room's chat (said, refused, out of a room); « Mes livres en ligne » — a
// book of another device too —, « Prolonger » and « Retirer… », the books' records here following; changed since:
// « Republier » under the same name and id; offline since: « Publier de nouveau ».
import type { Book, BookWithPages } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOOK_ERRORS } from '@slopesque/shared';
import { useStore } from '../../../app/store';
import { answerTo, resetNet, sent } from '../../../testing/net';
import { roomState } from '../../../testing/room';
import { onChatInsert } from '../../chat/insert';
import { resetLater } from '../memory';
import { MemoryBooks, type BookStore } from '../storage';
import { BOOK_ID, builtBook, fakeFetch, fakeServer, ORIGIN, type FakeServer } from './test-support';
import { connected, onlineBook, openPublish } from './test-outputs';
import { LOCAL_NOT_RECORDED, NO_ROOM_TO_SHARE, SENT_TO_CHAT } from './words';
import { closeFinishes } from '../finish/test-support';

const DAY = 86_400_000;

vi.mock('../../../app/net', () => import('../../../testing/net').then(m => m.fakeNet));
vi.mock('../preview', async importOriginal => ({
  ...(await importOriginal<typeof import('../preview')>()),
  BookPreview: () => null,
}));
vi.mock('../export', async importOriginal => {
  const { builtBook: built } = await import('./test-support');
  return { ...(await importOriginal<typeof import('../export')>()), bookFiles: async () => built() };
});
vi.mock('../finish/weights', () => ({
  useWeigh: () => () => ({ publish: 3 << 20, html: 0, site: 0, epub: 0, pdfScreen: 0, pdfPrint: 0, pdfCover: 0 }),
}));

let store: BookStore,
  server: FakeServer,
  n = 0;
const iso = (ms: number) => new Date(ms).toISOString();
const toasts = () => useStore.getState().toasts.map(({ message, tone }) => ({ message, tone }));

beforeEach(() => {
  resetLater();
  resetNet();
  server = fakeServer(builtBook());
  vi.stubGlobal('fetch', fakeFetch(server));
  answerTo('book:check-name', b => ({ ok: true, value: { ok: true, name: (b as { name: string }).name } }));
  connected();
  useStore.setState({ room: null });
  store = MemoryBooks.open(`http://s|online-${++n}`);
});
afterEach(async () => {
  cleanup();
  await closeFinishes();
  vi.unstubAllGlobals();
});

/** The fixture book with its copy online: published after its last change unless `changed`, ending in `days`. */
function published(o: { changed?: boolean; days?: number; name?: string } = {}): BookWithPages {
  const b = squareBook();
  const edited = Date.parse(b.book.updatedAt);
  const publish: Book['publish'] = {
    bookId: BOOK_ID,
    name: o.name ?? 'pipo-le-nuage',
    lastAt: iso(o.changed ? edited - DAY : Math.max(edited, Date.now() - DAY)),
    lastBuildHash: 'b'.repeat(64),
    expiresAt: iso(Date.now() + (o.days ?? 26) * DAY),
  };
  return { ...b, book: { ...b.book, publish } };
}
/** The book as the server lists it: its record's name and end. */
const mineOf = (b: BookWithPages) => {
  const p = b.book.publish!;
  const url = `${ORIGIN}/${p.name}/`;
  return onlineBook({ bookId: BOOK_ID, name: p.name, title: b.book.title, url, expiresAt: Date.parse(p.expiresAt) });
};

describe('a book online', () => {
  it('shares its address: read only, copied, opened, as a QR code', async () => {
    const write = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    const b = published();
    answerTo('book:list', () => ({ ok: true, value: [mineOf(b)] }));
    const out = await openPublish(store, b);
    const url = `${ORIGIN}/pipo-le-nuage/`;
    expect(within(out).getByText(/^En ligne jusqu’au .+ \(encore 26 j\)$/)).toBeTruthy();
    const address = within(out).getByRole('textbox', { name: 'Adresse du livre' });
    expect(address).toHaveProperty('value', url);
    expect(address).toHaveProperty('readOnly', true);
    expect(within(out).getByRole('img', { name: 'Code QR du livre' })).toBeTruthy();
    const open = within(out).getByRole('link', { name: /Ouvrir/ });
    expect([open.getAttribute('href'), open.getAttribute('target')]).toEqual([url, '_blank']);
    await userEvent.click(within(out).getAllByRole('button', { name: /Copier le lien/ })[0]!);
    expect(write).toHaveBeenCalledWith(url);
    expect(await within(out).findAllByText('Lien copié')).toBeTruthy();
  });

  it('« Envoyer le lien dans le chat » sends the book’s card (the server writes it), says it, the field untouched', async () => {
    useStore.setState({ room: roomState() });
    const b = published();
    answerTo('book:list', () => ({ ok: true, value: [mineOf(b)] }));
    const out = await openPublish(store, b);
    const inserted: string[] = [];
    const stop = onChatInsert(t => inserted.push(t));
    let release: (r: { ok: true; value: unknown }) => void = () => {};
    answerTo('book:send', () => new Promise(r => (release = r)));
    const button = within(out).getByRole('button', { name: /Envoyer le lien dans le chat/ });
    await userEvent.dblClick(button);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(sent.filter(s => s.ev.startsWith('chat') || s.ev === 'book:send')).toEqual([
      { ev: 'book:send', body: { bookId: BOOK_ID } },
    ]);
    act(() => release({ ok: true, value: null }));
    await waitFor(() => expect(toasts()).toContainEqual({ message: SENT_TO_CHAT, tone: 'ok' }));
    expect(within(out).getByRole('button', { name: /Envoyer le lien dans le chat/ })).toHaveProperty('disabled', false);
    stop();
    expect(inserted).toEqual([]);
  });

  it('« Envoyer le lien dans le chat » refused: the server’s reason said, the button ready again', async () => {
    useStore.setState({ room: roomState() });
    const b = published();
    answerTo('book:list', () => ({ ok: true, value: [mineOf(b)] }));
    answerTo('book:send', () => ({ ok: false, error: BOOK_ERRORS.offline }));
    const out = await openPublish(store, b);
    await userEvent.click(within(out).getByRole('button', { name: /Envoyer le lien dans le chat/ }));
    await waitFor(() => expect(toasts()).toContainEqual({ message: BOOK_ERRORS.offline, tone: 'danger' }));
    expect(toasts().map(t => t.message)).not.toContain(SENT_TO_CHAT);
    expect(within(out).getByRole('button', { name: /Envoyer le lien dans le chat/ })).toHaveProperty('disabled', false);
  });

  it('out of a room, « Envoyer le lien dans le chat » says why and sends nothing', async () => {
    const b = published();
    answerTo('book:list', () => ({ ok: true, value: [mineOf(b)] }));
    const out = await openPublish(store, b);
    const button = within(out).getByRole('button', { name: /Envoyer le lien dans le chat/ });
    expect([button.getAttribute('aria-disabled'), button.getAttribute('data-tip')]).toEqual(['true', NO_ROOM_TO_SHARE]);
    await userEvent.click(button);
    expect(sent.some(s => s.ev.startsWith('chat') || s.ev === 'book:send')).toBe(false);
  });

  it('changed since: « Republier » under its name and id', async () => {
    const b = published({ changed: true });
    answerTo('book:list', () => ({ ok: true, value: [mineOf(b)] }));
    const out = await openPublish(store, b);
    expect(within(out).getByText(/tu l’as modifié depuis\. Republier remplace le livre/)).toBeTruthy();
    await userEvent.click(within(out).getByRole('button', { name: /Republier/ }));
    await waitFor(() => expect(within(out).queryByText(/tu l’as modifié depuis/)).toBeNull());
    expect(server.tickets[0]).toMatchObject({ bookId: BOOK_ID, name: 'pipo-le-nuage' });
    expect((await store.list())[0]?.publish.state).toBe('published');
  });

  it('offline since: « Publier de nouveau » under the former name while it is free, else asks another', async () => {
    const b = published({ days: -3 });
    answerTo('book:list', () => ({ ok: true, value: [] }));
    const out = await openPublish(store, b);
    expect(within(out).getByText(/^Hors ligne depuis le /)).toBeTruthy();
    const name = within(out).getByRole('textbox', { name: 'Nom de l’adresse' });
    expect(name).toHaveProperty('value', 'pipo-le-nuage');
    await within(out).findByText('Libre');
    expect(name).toHaveProperty('readOnly', true);
    await userEvent.click(within(out).getByRole('button', { name: 'Publier de nouveau' }));
    await within(out).findByText(/^En ligne jusqu’au/);
    expect(server.tickets[0]).toMatchObject({ name: 'pipo-le-nuage' });
    cleanup();

    store = MemoryBooks.open(`http://s|online-${++n}`);
    answerTo('book:check-name', b => {
      const { name: asked } = b as { name: string };
      return { ok: true, value: { ok: false, name: asked, reason: 'taken' } };
    });
    const again = await openPublish(store, published({ days: -3 }));
    expect(await within(again).findByText('Déjà pris par un livre en ligne')).toBeTruthy();
    expect(within(again).getByRole('textbox', { name: 'Nom de l’adresse' })).toHaveProperty('readOnly', false);
  });
});

describe('« Mes livres en ligne »', () => {
  it('lists my books, one of another device too; « Prolonger » and « Retirer… » follow at once, here too', async () => {
    const other = squareBook();
    const otherId = '99999999-2222-4333-8444-555555555555';
    const elsewhere = onlineBook({
      bookId: '88888888-2222-4333-8444-555555555555',
      title: 'D’ailleurs',
      name: 'ailleurs',
    });
    const kept = onlineBook({
      bookId: otherId,
      title: 'Mon autre livre',
      name: 'mon-autre-livre',
      expiresAt: Date.now() + 2 * DAY,
    });
    await store.create({
      ...other,
      book: {
        ...other.book,
        id: '01JZZZZZZZZZZZZZZZZZZZZZZZ',
        title: 'Mon autre livre',
        publish: {
          bookId: otherId,
          name: 'mon-autre-livre',
          lastAt: iso(Date.now() - DAY),
          lastBuildHash: 'd'.repeat(64),
          expiresAt: iso(kept.expiresAt),
        },
      },
    });
    answerTo('book:list', () => ({ ok: true, value: [elsewhere, kept] }));
    const later = Date.now() + 30 * DAY;
    answerTo('book:extend', b => ({
      ok: true,
      value: { ...kept, bookId: (b as { bookId: string }).bookId, expiresAt: later },
    }));
    answerTo('book:unpublish', () => ({ ok: true, value: null }));
    const out = await openPublish(store, squareBook());
    const mine = within(out).getByRole('region', { name: 'Mes livres en ligne' });
    const row = async (title: string) => (await within(mine).findByText(title)).closest('li')!;
    expect(within(await row('D’ailleurs')).getByText(`${ORIGIN}/la-foret-bleue/`)).toBeTruthy();
    expect(within(await row('Mon autre livre')).getByText(/^12 Mo · encore 2 j/)).toBeTruthy();

    await userEvent.click(within(await row('Mon autre livre')).getByRole('button', { name: 'Prolonger' }));
    await waitFor(async () => expect(within(await row('Mon autre livre')).getByText(/encore 30 j/)).toBeTruthy());
    expect(sent.find(s => s.ev === 'book:extend')?.body).toEqual({ bookId: otherId });
    await waitFor(async () => {
      const m = (await store.list()).find(x => x.title === 'Mon autre livre');
      expect(Date.parse(m!.publish.expiresAt!)).toBe(later);
    });

    await userEvent.click(within(await row('Mon autre livre')).getByRole('button', { name: 'Retirer…' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Retirer ce livre ?' });
    expect(confirm.textContent).toContain(
      'Le lien ne marchera plus. Les aperçus déjà envoyés dans d’autres applications peuvent y rester.',
    );
    await userEvent.click(within(confirm).getByRole('button', { name: 'Retirer' }));
    await waitFor(() => expect(within(mine).queryByText('Mon autre livre')).toBeNull());
    expect(sent.find(s => s.ev === 'book:unpublish')?.body).toEqual({ bookId: otherId });
    await waitFor(async () =>
      expect((await store.list()).find(x => x.title === 'Mon autre livre')?.publish.state).toBe('expired'),
    );
    expect(within(mine).getByText('D’ailleurs')).toBeTruthy();
  });

  it('the open book: « Prolonger » keeps it online, « Retirer… » takes it offline', async () => {
    const b = published({ days: 2 });
    answerTo('book:list', () => ({ ok: true, value: [mineOf(b)] }));
    answerTo('book:extend', () => ({ ok: true, value: { ...mineOf(b), expiresAt: Date.now() + 30 * DAY } }));
    answerTo('book:unpublish', () => ({ ok: true, value: null }));
    const out = await openPublish(store, b);
    expect(within(out).getByText(/\(encore 2 j\)$/)).toBeTruthy();
    const copy = () =>
      within(out)
        .getByText(/^En ligne jusqu’au/)
        .closest('.mph-pub-online') as HTMLElement;
    await userEvent.click(within(copy()).getByRole('button', { name: 'Prolonger' }));
    expect(await within(out).findByText(/\(encore 30 j\)$/)).toBeTruthy();
    expect((await store.list())[0]?.publish.state).toBe('published');
    await userEvent.click(within(copy()).getByRole('button', { name: 'Retirer…' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Retirer ce livre ?' });
    expect(confirm.textContent).toContain('Les aperçus déjà envoyés dans d’autres applications peuvent y rester.');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Retirer' }));
    expect(await within(out).findByText(/^Hors ligne depuis le /)).toBeTruthy();
    expect((await store.list())[0]?.publish.state).toBe('expired');
  });

  it('« Prolonger » done online, its record not written here: said, the book still prolonged', async () => {
    const b = published({ days: 2 });
    answerTo('book:list', () => ({ ok: true, value: [mineOf(b)] }));
    answerTo('book:extend', () => ({ ok: true, value: { ...mineOf(b), expiresAt: Date.now() + 30 * DAY } }));
    const out = await openPublish(store, b);
    vi.spyOn(store, 'writeBook').mockRejectedValue(new Error('disk full'));
    const mine = within(out).getByRole('region', { name: 'Mes livres en ligne' });
    const row = (await within(mine).findByText(b.book.title)).closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Prolonger' }));
    await waitFor(() => expect(useStore.getState().toasts.map(t => t.message)).toContain(LOCAL_NOT_RECORDED));
    expect(within(row).getByText(/encore 30 j/)).toBeTruthy();
  });
});
