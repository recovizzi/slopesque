// @vitest-environment happy-dom
// « Publier en ligne » in « Terminer », over a book in memory and a server in memory (book-publish « Publication
// indisponible et sa raison », « Choisir le nom de l'adresse », « Progression, annulation et reprise », « Limites d'un
// livre et d'un compte », « Premier arrivé parmi les livres en ligne »): the output greyed with its reason; the name
// checked as it is typed; a publication with its progress, only the missing files sent, its record written without
// « modifié depuis », its version kept, its link sent to the room's chat; « Annuler » then a resume under the same server
// id; a cut, then « Réessayer »; the name taken at the commit; the weight and the quota said before anything is sent.
import { squareBook } from '@slopesque/book/fixtures';
import { BOOK_ERRORS, bookQuotaError } from '@slopesque/shared';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { OFFLINE } from '../../../lib/text';
import { answerTo, resetNet, sent } from '../../../testing/net';
import { roomState } from '../../../testing/room';
import { resetLater } from '../memory';
import { MemoryBooks, type BookStore } from '../storage';
import { NO_ACCOUNT, NO_SERVER } from './hosting';
import { BOOK_ID, builtBook, fakeFetch, fakeServer, type FakeServer } from './test-support';
import { connected, HOSTING, onlineBook, openOutputs, openPublish } from './test-outputs';
import { NO_ANSWER, ONLINE_NOT_RECORDED, SENT_TO_CHAT } from './words';
import { closeFinishes } from '../finish/test-support';

const MB = 1024 * 1024;
const weights = vi.hoisted(() => ({ publish: 3 * 1024 * 1024 }));

vi.mock('../../../app/net', () => import('../../../testing/net').then(m => m.fakeNet));
vi.mock('../preview', async importOriginal => ({
  ...(await importOriginal<typeof import('../preview')>()),
  BookPreview: () => null,
}));
vi.mock('../export', async importOriginal => {
  const { builtBook: built } = await import('./test-support');
  return {
    ...(await importOriginal<typeof import('../export')>()),
    bookFiles: async (ctx: { progress?: (d: number, t: number) => void }) => {
      ctx.progress?.(2, 8);
      return built(512 * 1024);
    },
  };
});
vi.mock('../finish/weights', () => ({
  useWeigh: () => () => ({ ...weights, html: 0, site: 0, epub: 0, pdfScreen: 0, pdfPrint: 0, pdfCover: 0 }),
}));

let store: BookStore,
  server: FakeServer,
  n = 0;

beforeEach(() => {
  resetLater();
  resetNet();
  weights.publish = 3 * MB;
  server = fakeServer(builtBook(512 * 1024));
  vi.stubGlobal('fetch', fakeFetch(server));
  answerTo('book:list', () => ({ ok: true, value: [] }));
  answerTo('book:check-name', b => {
    const { name } = b as { name: string };
    return { ok: true, value: name === 'deja-pris' ? { ok: false, name, reason: 'taken' } : { ok: true, name } };
  });
  connected();
  useStore.setState({ room: null });
  store = MemoryBooks.open(`http://s|publish-${++n}`);
});
afterEach(async () => {
  cleanup();
  await closeFinishes();
  vi.unstubAllGlobals();
});

const files = () => server.calls.filter(c => c.startsWith('file'));
const field = (out: HTMLElement) => within(out).getByRole('textbox', { name: 'Nom de l’adresse' });
const publishButton = (out: HTMLElement) => within(out).getByRole('button', { name: /^Publier$/ });
const retype = async (out: HTMLElement, text: string) => {
  await userEvent.clear(field(out));
  await userEvent.type(field(out), text);
};

describe('« Publier en ligne » greyed', () => {
  it('says why under its row; the downloads stay; the help says the days', async () => {
    useStore.setState({ conn: 'reconnecting' });
    const win = await openOutputs(store, squareBook());
    const row = () => within(win).getByRole('button', { name: /Publier en ligne/ });
    expect(row().textContent).toContain(NO_SERVER);
    expect(row()).toHaveProperty('disabled', true);
    expect(within(win).getByRole('button', { name: /HTML/ })).toHaveProperty('disabled', false);
    act(() => connected({ books: null }));
    expect(row().textContent).toContain(BOOK_ERRORS.off);
    act(() => useStore.setState({ books: HOSTING, account: null }));
    expect(row().textContent).toContain(NO_ACCOUNT);
    act(() => connected());
    expect(row().textContent).toContain('Un lien à partager, en ligne 30 jours.');
    expect(row()).toHaveProperty('disabled', false);
  });
});

describe('the name of the address', () => {
  it('is the slug at first, checked as it is typed: free, too short, reserved, taken, folded', async () => {
    const b = squareBook();
    const out = await openPublish(store, b);
    expect(within(out).getByText(`${new URL(HOSTING.origin).host}/`)).toBeTruthy();
    expect(field(out)).toHaveProperty('value', b.book.slug);
    expect(within(out).getByText('Qui connaît l’adresse peut lire le livre.')).toBeTruthy();
    expect(await within(out).findByText('Libre')).toBeTruthy();
    expect(publishButton(out).getAttribute('aria-disabled')).not.toBe('true');

    sent.length = 0;
    await retype(out, 'lou');
    expect(within(out).getByText(/^Au moins 4 caractères : les noms plus courts ne se réservent pas\./)).toBeTruthy();
    expect(publishButton(out).getAttribute('aria-disabled')).toBe('true');
    await retype(out, 'Livres');
    expect(within(out).getByText('Ce nom est réservé.')).toBeTruthy();
    expect(sent.filter(s => s.ev === 'book:check-name')).toEqual([]);

    await retype(out, 'deja-pris');
    expect(await within(out).findByText('Déjà pris par un livre en ligne')).toBeTruthy();
    expect(publishButton(out).getAttribute('aria-disabled')).toBe('true');
    await retype(out, 'Pipo & Lou, l’Été !');
    expect(await within(out).findByText('Libre')).toBeTruthy();
    expect(within(out).getByText('pipo-lou-l-ete ·')).toBeTruthy();
    expect(sent.at(-1)).toEqual({ ev: 'book:check-name', body: { name: 'pipo-lou-l-ete', bookId: null } });
  });

  it('checks the name again as soon as the connection comes back', async () => {
    answerTo('book:check-name', () => ({ ok: false, error: OFFLINE }));
    const out = await openPublish(store, squareBook());
    act(() => useStore.setState({ conn: 'reconnecting' }));
    expect(await within(out).findByText(OFFLINE)).toBeTruthy();
    expect(within(out).getByText(NO_SERVER)).toBeTruthy();
    expect(publishButton(out).getAttribute('aria-disabled')).toBe('true');
    answerTo('book:check-name', b => ({ ok: true, value: { ok: true, name: (b as { name: string }).name } }));
    act(() => useStore.setState({ conn: 'ok' }));
    expect(await within(out).findByText('Libre')).toBeTruthy();
    expect(publishButton(out).getAttribute('aria-disabled')).not.toBe('true');
  });

  it('says the server’s refusal of a check and keeps the field', async () => {
    answerTo('book:check-name', () => ({ ok: false, error: BOOK_ERRORS.names }));
    const out = await openPublish(store, squareBook());
    expect(await within(out).findByText(BOOK_ERRORS.names)).toBeTruthy();
    expect(field(out)).toHaveProperty('readOnly', false);
  });
});

describe('publishing', () => {
  it('puts the book online: progress, the missing files, its record without « modifié depuis », its version, its link to the chat', async () => {
    useStore.setState({ room: roomState() });
    const b = squareBook();
    const out = await openPublish(store, b);
    await within(out).findByText('Libre');
    const held = server.holdNext();
    await userEvent.click(publishButton(out));
    expect(await within(out).findByText('Envoi (0 / 5 Mo)…')).toBeTruthy();
    expect(within(out).getByRole('meter', { name: 'Publication' })).toBeTruthy();
    held.release();
    expect(await within(out).findByText(/^En ligne jusqu’au .+ \(encore 30 j\)$/)).toBeTruthy();
    expect(files()).toHaveLength(10);
    expect(server.tickets[0]).toMatchObject({ bookId: null, name: b.book.slug, fileCount: 10 });
    const [meta] = await store.list();
    expect(meta?.publish).toMatchObject({ state: 'published', bookId: BOOK_ID, name: b.book.slug });
    await waitFor(async () =>
      expect((await store.versions(b.book.id)).some(v => v.origin === 'publish' && /^Publié le /.test(v.name))).toBe(
        true,
      ),
    );
    const url = `${HOSTING.origin}/${b.book.slug}/`;
    expect(within(out).getByRole('textbox', { name: 'Adresse du livre' })).toHaveProperty('value', url);
    await userEvent.click(within(out).getByRole('button', { name: /Envoyer le lien dans le chat/ }));
    expect(sent.filter(s => s.ev === 'book:send' || s.ev === 'chat:send')).toEqual([
      { ev: 'book:send', body: { bookId: BOOK_ID } },
    ]);
    await waitFor(() => expect(useStore.getState().toasts.map(t => t.message)).toContain(SENT_TO_CHAT));
  });

  it('online, its record not written on the device: said as such, never as a failure to retry', async () => {
    const out = await openPublish(store, squareBook());
    await within(out).findByText('Libre');
    vi.spyOn(store, 'writeBook').mockRejectedValueOnce(new Error('disk full'));
    await userEvent.click(publishButton(out));
    await waitFor(() => expect(useStore.getState().toasts.map(t => t.message)).toContain(ONLINE_NOT_RECORDED));
    expect(server.tickets).toHaveLength(1);
    expect(within(out).queryByRole('button', { name: 'Réessayer' })).toBeNull();
    expect(within(out).queryByText('disk full')).toBeNull();
  });

  it('« Annuler » stops it, nothing committed; publishing again resumes under the same server id', async () => {
    const out = await openPublish(store, squareBook());
    await within(out).findByText('Libre');
    const held = server.holdNext();
    await userEvent.click(publishButton(out));
    await within(out).findByText(/^Envoi/);
    await userEvent.click(within(out).getByRole('button', { name: 'Annuler' }));
    held.release();
    expect(await within(out).findByRole('button', { name: /^Publier$/ })).toBeTruthy();
    expect(server.calls).not.toContain('commit');
    await userEvent.click(publishButton(out));
    await within(out).findByText(/^En ligne jusqu’au/);
    expect(server.tickets.map(t => t.bookId)).toEqual([null, BOOK_ID]);
  });

  it('goes on when the connection is lost during the upload (its files go over HTTP)', async () => {
    const out = await openPublish(store, squareBook());
    await within(out).findByText('Libre');
    const held = server.holdNext();
    await userEvent.click(publishButton(out));
    await within(out).findByText(/^Envoi/);
    act(() => useStore.setState({ conn: 'reconnecting' }));
    expect(within(out).getByText(NO_SERVER)).toBeTruthy();
    held.release();
    expect(await within(out).findByText(/^En ligne jusqu’au/)).toBeTruthy();
  });

  it('a cut on the way: said with « Réessayer », which sends only what the server still misses', async () => {
    const out = await openPublish(store, squareBook());
    await within(out).findByText('Libre');
    server.dropAfter(4);
    await userEvent.click(publishButton(out));
    expect(await within(out).findByText(NO_ANSWER)).toBeTruthy();
    expect(files()).toHaveLength(4);
    server.calls.length = 0;
    await userEvent.click(within(out).getByRole('button', { name: 'Réessayer' }));
    await within(out).findByText(/^En ligne jusqu’au/);
    expect(files()).toHaveLength(6);
  });

  it('the name taken at the commit: said, the field back, the files kept for another name', async () => {
    const out = await openPublish(store, squareBook());
    await within(out).findByText('Libre');
    server.takeNext();
    await userEvent.click(publishButton(out));
    expect(await within(out).findByText(BOOK_ERRORS.taken)).toBeTruthy();
    expect(within(out).queryByRole('button', { name: 'Réessayer' })).toBeNull();
    await retype(out, 'un-autre-nom');
    await within(out).findByText('Libre');
    server.calls.length = 0;
    await userEvent.click(publishButton(out));
    await within(out).findByText(/^En ligne jusqu’au/);
    expect(files()).toEqual([]);
    expect(server.tickets.at(-1)).toMatchObject({ bookId: BOOK_ID, name: 'un-autre-nom' });
  });

  it('says the weight over the limit and the quota reached, and sends nothing', async () => {
    weights.publish = 72 * MB;
    const out = await openPublish(store, squareBook());
    expect(within(out).getByText(/^72 Mo, 60 au plus : baisse la définition des textures ou des sons\./)).toBeTruthy();
    expect(publishButton(out).getAttribute('aria-disabled')).toBe('true');
    cleanup();

    store = MemoryBooks.open(`http://s|publish-${++n}`);
    weights.publish = 3 * MB;
    const five = [1, 2, 3, 4, 5].map(i => onlineBook({ bookId: `11111111-2222-4333-8444-55555555555${i}` }));
    answerTo('book:list', () => ({ ok: true, value: five }));
    const again = await openPublish(store, squareBook());
    expect(await within(again).findByText(bookQuotaError(5))).toBeTruthy();
    await within(again).findByText('Libre');
    expect(publishButton(again).getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(publishButton(again));
    expect(server.tickets).toEqual([]);
  });

  it('says a refusal of the server at the ticket as it gives it', async () => {
    answerTo('book:get-ticket', () => ({ ok: false, error: BOOK_ERRORS.rights }));
    const out = await openPublish(store, squareBook());
    await within(out).findByText('Libre');
    await userEvent.click(publishButton(out));
    expect(await screen.findByText(BOOK_ERRORS.rights)).toBeTruthy();
    expect(files()).toEqual([]);
  });
});
