// @vitest-environment happy-dom
// A proposition's picture in the image viewer (openspec: add-proposals-app, « Lire une proposition »): a click on an
// image of the reader opens it (the viewer's source `proposal`), named after the author, its info box showing the title,
// without the chat's reply bar; it downloads under the author's name and the proposition's time; it closes with the
// viewer's Toast when an edit takes the picture off, silently when the proposition is removed (the reader says it),
// and on a room change.
import type { ProposalView, RichDoc } from '@slopesque/shared';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../../app/net', () => import('../../testing/net').then(m => m.fakeNet));

const { useStore } = await import('../../app/store');
const { emitProposal } = await import('../../app/proposal-live');
const { DocReaderHost } = await import('../richtext/reader/DocReader');
const { closeReader } = await import('../richtext/reader/store');
const { ImageViewer } = await import('../viewer/ImageViewer');
const { useViewer } = await import('../viewer/sources');
const { REMOVED } = await import('../viewer/actions');
const { downloadName } = await import('../viewer/model');
const { readProposal } = await import('./reader');
const { card, seat, NOW } = await import('./test-kit');
const { answerTo, resetNet, sent } = await import('../../testing/net');

const REF = '6f1e3c1a-1111-4222-8333-944455556666';
const media = { kind: 'image', ref: REF, gif: null, size: 'm', align: 'center', caption: null } as const;
const AT = NOW - 3_600_000;
const proposal = (withPicture: boolean): ProposalView => {
  const doc: RichDoc = {
    v: 1,
    title: 'Des tapis de table',
    content: [
      { type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: 'Regardez', marks: [] }] },
      ...(withPicture ? [{ type: 'media' as const, attrs: media }] : []),
    ],
  };
  const picture = { src: 'http://s.test/media/m1', full: 'http://s.test/media/m1/full', w: 800, h: 600 };
  return {
    ...card(1, { author: 'max', at: AT, title: doc.title }),
    doc,
    pictures: withPicture ? { [REF]: { ...picture, animated: false } } : {},
  };
};

const fetched: string[] = [];
beforeEach(() => {
  resetNet();
  fetched.length = 0;
  answerTo('proposal:get', () => ({ ok: true, value: proposal(true) }));
  vi.stubGlobal('fetch', (url: string) => {
    fetched.push(url);
    return Promise.resolve(new Response(new Blob(['png'], { type: 'image/png' })));
  });
  // the viewer's area measured as in the usual panel (happy-dom lays nothing out)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly seen: (e: { contentRect: { width: number; height: number } }[]) => void) {}
      observe() {
        this.seen([{ contentRect: { width: 780, height: 571 } }]);
      }
      disconnect() {}
    },
  );
  seat();
});
afterEach(() => {
  closeReader();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState({ room: null, account: null, conn: 'idle', toasts: [] });
  useViewer.setState({ target: null });
});

const toasts = () => useStore.getState().toasts.map(t => t.message);
/** The proposition read, its picture clicked: the viewer. */
async function openPicture() {
  render(
    <>
      <DocReaderHost />
      <ImageViewer />
    </>,
  );
  act(() => readProposal('ABCD-EFGH', 1));
  const reader = await screen.findByRole('dialog', { name: 'Proposition de Max : Des tapis de table' });
  await userEvent.click(within(reader).getByRole('button', { name: 'Agrandir : Image' }));
  return screen.findByRole('dialog', { name: 'Image de Max' });
}

test('a click on an image of the reader opens it in the viewer: the author, the title, no reply bar', async () => {
  const viewer = await openPicture();
  expect(useViewer.getState().target).toMatchObject({ source: 'proposal', key: { id: 1, n: 0 }, leaving: false });
  expect(sent.filter(({ ev }) => ev === 'proposal:get')).toHaveLength(2); // the reader's, the viewer's
  await within(viewer).findByRole('img', { name: 'Image de Max' });
  expect(document.querySelector('.viewer-info-text')?.textContent).toBe('Des tapis de table');
  expect(within(viewer).queryByRole('textbox')).toBeNull();
  const actions = within(document.querySelector<HTMLElement>('.viewer-actions')!).getAllByRole('button');
  expect(actions.map(b => b.getAttribute('aria-label'))).toEqual([
    'Modifier dans Dessin',
    "Copier l'image",
    'Télécharger',
    'Ouvrir l’image dans le navigateur ou un nouvel onglet',
  ]);
});

test('« Télécharger »: the server’s file, named after the author and the proposition’s time', async () => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await openPicture();
  await userEvent.click(screen.getByRole('button', { name: 'Télécharger' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'PNG' }));
  await waitFor(() => expect(click).toHaveBeenCalled());
  expect(fetched).toContain('http://s.test/media/m1/download?as=png');
  expect(document.querySelector<HTMLAnchorElement>('.viewer-download')!.download).toBe(downloadName('Max', AT, 'png'));
});

test('an edit takes the picture off: the viewer closes with its Toast, the reader stays', async () => {
  await openPicture();
  answerTo('proposal:get', () => ({ ok: true, value: proposal(false) }));
  act(() => emitProposal({ type: 'edited', card: card(1, { author: 'max' }) }));
  await waitFor(() => expect(toasts()).toContain(REMOVED));
  expect(useViewer.getState().target?.leaving).toBe(true);
  expect(screen.getByRole('dialog', { name: /^Proposition de Max/ })).toBeTruthy();
});

test('the proposition removed: the viewer closes without a word of its own, the reader says it', async () => {
  await openPicture();
  act(() => emitProposal({ type: 'removed', id: 1 }));
  await waitFor(() => expect(toasts()).toContain('Cette proposition n’est plus disponible.'));
  await waitFor(() => expect(useViewer.getState().target?.leaving).toBe(true));
  expect(toasts()).not.toContain(REMOVED);
});

test('another room closes it at once', async () => {
  await openPicture();
  const room = useStore.getState().room!;
  act(() => useStore.setState({ room: { ...room, room: { ...room.room, key: 'ZZZZ-ZZZZ' } } }));
  await waitFor(() => expect(useViewer.getState().target).toBeNull());
  expect(toasts()).toEqual([]);
});
