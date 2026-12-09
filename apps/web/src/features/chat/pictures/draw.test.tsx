// @vitest-environment happy-dom
// The viewer's pencil (openspec add-draw-app, chat-activity « Modifier une image dans Dessin depuis la visionneuse »):
// the fourth round button, first of the row; a click reads the large version, fades the viewer out and opens Dessin
// with the picture, the angle shown, « Image de Léa » and the return path « Répondre à Léa avec ce dessin » — which
// sends the drawing as a chat picture in reply to that message, or says why not (the message gone, another room).
import type { MessageView } from '@slopesque/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { DrawRequest } from '../../draw/app/request';
import { account, member, roomState } from '../../../testing/room';

const sent = vi.hoisted(() => [] as { ev: string; body: unknown }[]);
const uploads = vi.hoisted(() => [] as { usage: string; file: Blob }[]);
vi.mock('../../../app/net', () => ({
  request: (ev: string, body: unknown) => {
    sent.push({ ev, body });
    return Promise.resolve({ ok: true, value: null });
  },
  toggleGifFavorite: () => {},
}));
vi.mock('../../../app/upload', () => ({
  upload: (usage: string, file: Blob) => {
    uploads.push({ usage, file });
    return Promise.resolve({ ok: true, value: { id: '6f1e3c1a-1111-4222-8333-944455556666', url: 'u', w: 1, h: 1 } });
  },
}));
const opened = vi.hoisted(() => [] as DrawRequest[]);
vi.mock('../../draw/app/request', () => ({ openInDraw: (r: DrawRequest) => opened.push(r) }));

const { useStore } = await import('../../../app/store');
const { ImageViewer } = await import('../../viewer/ImageViewer');
const { useViewer } = await import('../../viewer/sources');
const { viewChatPicture } = await import('./chat-source');
const { DRAW_WORDS } = await import('../../viewer/draw');
const { REPLY_WORDS, replyPath } = await import('./draw');
const { ACTIONS } = await import('../../viewer/model');

const photo = (id: number, from: string) =>
  ({
    id,
    from,
    kind: 'media',
    text: 'coucher de soleil',
    at: Date.now() - 10_000,
    reply: null,
    reactions: {},
    media: {
      kind: 'image',
      src: `http://s.test/media/p${id}`,
      full: `http://s.test/media/p${id}/full`,
      animated: false,
      frameCount: 1,
      w: 800,
      h: 600,
      gif: null,
      removed: false,
    },
  }) as MessageView;
const fetched: string[] = [];

beforeEach(() => {
  sent.length = 0;
  uploads.length = 0;
  opened.length = 0;
  fetched.length = 0;
  vi.stubGlobal('fetch', (url: string) => {
    fetched.push(url);
    return Promise.resolve(new Response(new Blob(['large'], { type: 'image/webp' })));
  });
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
  const room = roomState({
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [member({ id: 'lea', name: 'Léa', hue: 200 }), member({ id: 'hugo', name: 'Hugo', hue: 30 })],
    emoji: [],
    stickers: [],
    scope: '',
    chat: {
      messages: [photo(1, 'lea'), photo(2, 'hugo'), photo(3, 'lea')],
      more: false,
      start: 'begin',
      after: null,
    },
  });
  useStore.setState({
    account: account({ id: 'hugo', name: 'Hugo' }),
    room: room,
    conn: 'ok',
    toasts: [],
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  useStore.setState({ room: null, account: null, toasts: [] });
  useViewer.setState({ target: null });
});

const show = (id: number) => {
  viewChatPicture(id, 'media');
  render(<ImageViewer />);
};

describe('the pencil', () => {
  test('the fourth round button, first of the row (its width counts four)', async () => {
    show(1);
    const row = document.querySelector<HTMLElement>('.viewer-actions')!;
    const names = within(row)
      .getAllByRole('button')
      .map(b => b.getAttribute('aria-label'));
    expect(names.slice(0, 3)).toEqual(['Modifier dans Dessin', "Copier l'image", 'Télécharger']);
    expect(names).toHaveLength(4);
    expect(ACTIONS).toBe(4 * 32 + 3 * 6);
  });

  test('a click: the large version read, the viewer fading out, Dessin asked at the angle shown', async () => {
    show(1);
    await userEvent.click(screen.getByRole('button', { name: 'Tourner de 90° à droite' }));
    await userEvent.click(screen.getByRole('button', { name: 'Modifier dans Dessin' }));
    await waitFor(() => expect(opened).toHaveLength(1));
    expect(fetched).toEqual(['http://s.test/media/p1/full']);
    expect(useViewer.getState().target?.leaving).toBe(true);
    const [r] = opened;
    expect(r).toMatchObject({ rotation: 90, name: 'Image de Léa' });
    expect(await r!.image.text()).toBe('large');
    expect(r!.back).toMatchObject({ label: 'Répondre à Léa avec ce dessin', icon: 'reply' });
  });

  test('a picture of mine: « Répondre avec ce dessin », « Mon image »', async () => {
    show(2);
    await userEvent.click(screen.getByRole('button', { name: 'Modifier dans Dessin' }));
    await waitFor(() => expect(opened).toHaveLength(1));
    expect(opened[0]).toMatchObject({ rotation: 0, name: 'Mon image', back: { label: 'Répondre avec ce dessin' } });
  });

  test('the file unreadable: said, the viewer stays, Dessin not asked', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    show(3); // a picture never read (the files read are kept a while)
    await userEvent.click(screen.getByRole('button', { name: 'Modifier dans Dessin' }));
    await waitFor(() => expect(useStore.getState().toasts.map(t => t.message)).toContain(DRAW_WORDS.unreadable));
    expect(opened).toHaveLength(0);
    expect(useViewer.getState().target?.leaving).toBe(false);
  });
});

describe('the return path', () => {
  const drawing = new Blob(['drawn'], { type: 'image/webp' });
  const back = () => replyPath({ room: 'ABCD-EFGH', id: 1, author: 'Léa', mine: false });

  test('the drawing uploaded as a chat picture, then sent in reply to the message; its Toast’s words', async () => {
    expect(await back().deliver(drawing)).toBeNull();
    expect(uploads).toEqual([{ usage: 'chat', file: drawing }]);
    expect(sent).toEqual([
      {
        ev: 'chat:send-image',
        body: { mediaId: '6f1e3c1a-1111-4222-8333-944455556666', text: '', replyTo: 1, mentions: [] },
      },
    ]);
    expect(useStore.getState().toasts).toEqual([]); // said by the export window, in the path's words
    expect(back().done).toBe(REPLY_WORDS.sent);
  });

  test('the message gone, taken off, another room, the connection down: said, nothing sent', async () => {
    const room = useStore.getState().room!;
    const set = (messages: MessageView[]) => useStore.setState({ room: { ...room, chat: { ...room.chat, messages } } });
    set([photo(2, 'hugo')]);
    expect(await back().deliver(drawing)).toBe(REPLY_WORDS.gone);
    set([{ ...photo(1, 'lea'), kind: 'removed', data: null }]);
    expect(await back().deliver(drawing)).toBe(REPLY_WORDS.gone);
    set([photo(1, 'lea')]);
    useStore.setState({ conn: 'reconnecting' as never });
    expect(await back().deliver(drawing)).toBe(REPLY_WORDS.offline);
    useStore.setState({ conn: 'ok', room: { ...room, room: { ...room.room, key: 'ZZZZ-ZZZZ' } } });
    expect(await back().deliver(drawing)).toBe(REPLY_WORDS.elsewhere);
    expect(uploads).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });
});
