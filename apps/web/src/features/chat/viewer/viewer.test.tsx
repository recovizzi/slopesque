// @vitest-environment happy-dom
// The image viewer (openspec: add-image-viewer): a click on a chat picture opens it (a dialog named after its author),
// not on a sticker; Escape closes it (fading out); a reply from its bar is a `chat:send` answering the picture's
// message, a single emoji a `chat:react`, each confirmed by a Toast, the viewer still open; the picture taken off while
// it is open closes it with a Toast.
import type { AccountView, MemberView, MessageView, RoomState } from '@slopesque/shared';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const sent: { ev: string; body: unknown }[] = [];
vi.mock('../../../app/net', () => ({
  request: (ev: string, body: unknown) => {
    sent.push({ ev, body });
    return Promise.resolve({ ok: true, value: null });
  },
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
  toggleGifFavorite: () => {},
}));
vi.mock('../../../lib/emoji', async orig => ({
  ...(await orig<typeof import('../../../lib/emoji')>()),
  loadCodes: () => Promise.resolve(),
}));

const { useStore } = await import('../../../app/store');
const { MessageList } = await import('../messages/MessageList');
const { ImageViewer } = await import('./ImageViewer');
const { REMOVED } = await import('./actions');

const media = { kind: 'image', src: 'http://s.test/media/abc', w: 800, h: 600, gif: null, removed: false } as const;
const picture = (id: number, kind: 'image' | 'sticker' = 'image') =>
  ({
    id,
    from: 'lea',
    kind: 'media',
    text: 'la vue',
    at: Date.now() - 10_000,
    reply: null,
    reactions: {},
    media: { ...media, kind },
  }) as MessageView;

beforeEach(() => {
  sent.length = 0;
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
  const room: Partial<RoomState> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [{ id: 'lea', name: 'Léa', hue: 200 } as MemberView, { id: 'hugo', name: 'Hugo', hue: 30 } as MemberView],
    emoji: [],
    stickers: [],
    scope: '',
    chat: { messages: [picture(1), picture(2, 'sticker')], hasMore: false, start: 'begin', since: null },
  };
  useStore.setState({
    account: { id: 'hugo', name: 'Hugo' } as AccountView,
    room: room as RoomState,
    conn: 'ok',
    toasts: [],
    viewer: null,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useStore.setState({ room: null, account: null, viewer: null, toasts: [] });
});

const view = () =>
  render(
    <>
      <MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />
      <ImageViewer />
    </>,
  );
const toasts = () => useStore.getState().toasts.map(t => t.message);

test('a click on a picture opens it, named after its author; a sticker is no button', async () => {
  view();
  expect(document.querySelector('[data-msg="2"] .msg-open')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: "Ouvrir l'image en grand" }));
  expect(screen.getByRole('dialog', { name: 'Image de Léa' })).toBeTruthy();
  expect(useStore.getState().viewer).toMatchObject({ id: 1, part: 'media', leaving: false });
});

test('Escape fades it out, then it is gone', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  view();
  await userEvent.click(screen.getByRole('button', { name: "Ouvrir l'image en grand" }));
  await userEvent.keyboard('{Escape}');
  expect(useStore.getState().viewer?.leaving).toBe(true);
  await act(() => vi.advanceTimersByTimeAsync(300));
  expect(useStore.getState().viewer).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  vi.useRealTimers();
});

test('a reply answers the picture’s message; a single emoji is a reaction; it stays open', async () => {
  view();
  await userEvent.click(screen.getByRole('button', { name: "Ouvrir l'image en grand" }));
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: "Répondre à l'image" });
  await userEvent.type(field, 'magnifique{Enter}');
  await vi.waitFor(() => expect(toasts()).toContain('Réponse envoyée'));
  expect(sent.at(-1)).toEqual({ ev: 'chat:send', body: { text: 'magnifique', mentions: [], replyTo: 1 } });
  expect(field.value).toBe('');
  await userEvent.type(field, '😍{Enter}');
  await vi.waitFor(() => expect(toasts()).toContain('Réaction ajoutée'));
  expect(sent.at(-1)).toEqual({ ev: 'chat:react', body: { id: 1, emoji: '😍' } });
  expect(screen.getByRole('dialog')).toBeTruthy();
});

test('the picture taken off while it is open: it closes, a Toast says why', async () => {
  view();
  await userEvent.click(screen.getByRole('button', { name: "Ouvrir l'image en grand" }));
  const room = useStore.getState().room!;
  const removed = { ...picture(1), media: { ...media, removed: true } } as MessageView;
  act(() =>
    useStore.setState({ room: { ...room, chat: { ...room.chat, messages: [removed, room.chat.messages[1]!] } } }),
  );
  await vi.waitFor(() => expect(toasts()).toContain(REMOVED));
  expect(useStore.getState().viewer?.leaving).toBe(true);
  fireEvent.keyDown(document, { key: 'Escape' }); // nothing more to close
});
