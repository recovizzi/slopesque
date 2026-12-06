// @vitest-environment happy-dom
// The image viewer (openspec: add-image-viewer): a click on a chat picture opens it (a dialog named after its author),
// not on a sticker; Escape closes it (fading out); a reply from its bar is a `chat:send` answering the picture's
// message, a single emoji a `chat:react` (one already given: a reply), each confirmed by a Toast, the viewer still
// open; the info box always open; the picture taken off while it is open closes it with a Toast. A provider's GIF
// (realistic GIPHY data, kept before `original` too) offers « GIF » and copies its link; a long animation offers WebP
// only, with the note.
import type { AccountView, MemberView, MessageView, RoomState } from '@slopesque/shared';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { valueOf } from '../composer/field.testing';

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

const media = {
  kind: 'image',
  src: 'http://s.test/media/abc',
  full: null,
  animated: false,
  frames: 1,
  w: 800,
  h: 600,
  gif: null,
  removed: false,
} as const;
const G = 'https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExcWZ4/3o7aCSPqXE5C6T8tBC';
const giphy = {
  id: '3o7aCSPqXE5C6T8tBC',
  provider: 'GIPHY',
  url: `${G}/200w.webp?cid=790b7611qfx&ep=v1_gifs_search&rid=200w.webp&ct=g`,
  w: 200,
  h: 113,
  title: 'Cat GIF',
  original: `${G}/giphy.gif?cid=790b7611qfx&ep=v1_gifs_search&rid=giphy.gif&ct=g`,
};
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

const withMedia = (m: Partial<MessageView['media'] & object>, reactions: Record<string, string[]> = {}) => {
  const room = useStore.getState().room!;
  const one = { ...picture(1), reactions, media: { ...media, ...m } } as MessageView;
  useStore.setState({ room: { ...room, chat: { ...room.chat, messages: [one] } } });
};
const openMenu = async () => {
  await userEvent.click(screen.getByRole('button', { name: /^Ouvrir (l'image|le GIF) en grand$/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Télécharger' }));
  return screen.getAllByRole('menuitem').map(i => [i.textContent, i.getAttribute('aria-disabled') === 'true']);
};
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
  expect(useStore.getState().viewer).toMatchObject({
    room: 'ABCD-EFGH',
    source: 'chat',
    key: { id: 1, part: 'media' },
    leaving: false,
  });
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
  const field = screen.getByRole('textbox', { name: "Répondre à l'image" });
  await userEvent.type(field, 'magnifique{Enter}');
  await vi.waitFor(() => expect(toasts()).toContain('Réponse envoyée'));
  expect(sent.at(-1)).toEqual({ ev: 'chat:send', body: { text: 'magnifique', mentions: [], replyTo: 1 } });
  expect(valueOf(field)).toBe('');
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

test('a single emoji I already gave goes as a reply; the info box is always open, its text shown', async () => {
  withMedia({}, { '😍': ['hugo'] });
  view();
  await userEvent.click(screen.getByRole('button', { name: "Ouvrir l'image en grand" }));
  const info = document.querySelector('.viewer-info')!;
  expect(info.className).toBe('glass viewer-info');
  expect(info.querySelector('.viewer-info-text')?.textContent).toBe('la vue');
  expect(info.querySelector('button')).toBeNull(); // no chevron, nothing to pin
  await userEvent.type(screen.getByRole('textbox', { name: "Répondre à l'image" }), '😍{Enter}');
  await vi.waitFor(() => expect(toasts()).toContain('Réponse envoyée'));
  expect(sent.at(-1)).toEqual({ ev: 'chat:send', body: { text: '😍', mentions: [], replyTo: 1 } });
});

test('a GIPHY GIF: « GIF » to download, its link copied', async () => {
  const write = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: write } });
  withMedia({ kind: 'gif', src: giphy.url, animated: true, frames: 0, gif: giphy });
  view();
  expect(await openMenu()).toEqual([['GIF', false]]);
  await userEvent.keyboard('{Escape}');
  await userEvent.click(screen.getByRole('button', { name: "Copier l'image" }));
  await vi.waitFor(() => expect(toasts()).toContain('Lien du GIF copié'));
  expect(write).toHaveBeenCalledWith(giphy.original);
});

test('a GIPHY GIF kept before `original` (a recent one, a favourite): its standard GIF deduced, « GIF » offered', async () => {
  const { gifRefOf } = await import('@slopesque/shared');
  const { original: _, ...before } = giphy;
  withMedia({ kind: 'gif', src: giphy.url, animated: true, frames: 0, gif: gifRefOf(before) });
  view();
  expect(await openMenu()).toEqual([['GIF', false]]);
  expect(useStore.getState().room!.chat.messages[0]!.media!.gif!.original).toBe(`${G}/giphy.gif`);
});

test('a long animation: WebP only, « GIF » unavailable and the note saying why', async () => {
  withMedia({ animated: true, frames: 150 });
  view();
  expect(await openMenu()).toEqual([
    ['WebP (tel quel)', false],
    ['GIF', true],
  ]);
  expect(document.querySelector('.viewer-menu-note')?.textContent).toBe(
    'GIF indisponible pour une longue animation : télécharge-la en WebP.',
  );
});
