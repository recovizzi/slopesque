// @vitest-environment happy-dom
// The room's custom emoji as pictures in the chat's field (openspec add-stickers-app, chat-activity « Emoji
// personnalisés dans le champ du chat »): a whole `:ouf:` typed, taken from the suggestions, inserted from the app or
// pasted shows its picture; Retour arrière erases it whole; the message leaves as the text `:ouf:`; a name that is not
// (or no longer) the room's stays text; the draft and the message being edited show their pictures too.
import type { AccountView, EmojiView, MemberView, MessageView, RoomState } from '@slopesque/shared';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { chatField, valueOf } from './field.testing';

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
const { Chat } = await import('../Chat');
const { insertInChat } = await import('../insert');
const { saveDraft } = await import('../../../lib/chat-draft');

const OUF = { name: 'ouf', url: '/media/ouf', by: 'hugo' } as EmojiView;
const msg = (id: number, from: string, text: string) =>
  ({ id, from, kind: 'text', text, at: Date.now() - 10_000, reply: null, reactions: {} }) as MessageView;

beforeEach(() => {
  sent.length = 0;
  const room: Partial<RoomState> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [{ id: 'lea', name: 'Léa', hue: 200 } as MemberView],
    emoji: [OUF],
    stickers: [],
    scope: '',
    chat: { messages: [msg(1, 'lea', 'enfin :ouf: !')], hasMore: false, start: 'begin', since: null },
  };
  useStore.setState({
    account: { id: 'lea', name: 'Léa' } as AccountView,
    room: room as RoomState,
    conn: 'ok',
    note: '',
    clockSkew: 0,
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  useStore.setState({ room: null, account: null, note: '' });
});

const pics = () => [...chatField().querySelectorAll('img')].map(i => [i.dataset.text, i.getAttribute('src')]);

test('typed: `:ouf:` whole becomes its picture, `:inconnu:` stays text; the message leaves as the text', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  await user.click(chatField());
  await user.keyboard('trop bien :ouf: :inconnu:');
  expect(pics()).toEqual([[':ouf:', '/media/ouf']]);
  expect(valueOf(chatField())).toBe('trop bien :ouf: :inconnu:');
  await user.keyboard('{Enter}');
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({
    ev: 'chat:send',
    body: { text: 'trop bien :ouf: :inconnu:', mentions: [], replyTo: null },
  });
  expect(valueOf(chatField())).toBe('');
});

test('Retour arrière after the picture erases it whole; the draft kept on the device is the text', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  await user.click(chatField());
  await user.keyboard('trop bien :ouf:');
  await user.keyboard('{Backspace}');
  expect(pics()).toEqual([]);
  expect(valueOf(chatField())).toBe('trop bien ');
  expect(JSON.stringify(localStorage)).toContain('trop bien ');
});

test('taken from the suggestions, inserted by the app, pasted: the picture', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  await user.click(chatField());
  await user.keyboard('a :ou');
  expect(screen.getAllByRole('option')[0]!.textContent).toBe(':ouf:');
  await user.keyboard('{Tab}');
  expect(valueOf(chatField())).toBe('a :ouf: ');
  act(() => insertInChat(':ouf: '));
  expect(valueOf(chatField())).toBe('a :ouf: :ouf: ');
  fireEvent.paste(chatField(), {
    clipboardData: { files: [], getData: (t: string) => (t === 'text/plain' ? 'et :ouf:\nlà' : '<b>non</b>') },
  });
  expect(valueOf(chatField())).toBe('a :ouf: :ouf: et :ouf: là');
  expect(pics()).toHaveLength(3);
  expect(chatField().querySelector('b')).toBeNull();
});

test('a draft found again, and my message being edited, show their pictures', () => {
  saveDraft(useStore.getState().device.server, 'ABCD-EFGH', 'lea', 'à plus :ouf:');
  render(<Chat />);
  expect(pics()).toEqual([[':ouf:', '/media/ouf']]);
  act(() => fireEvent.click(document.querySelector('[data-msg="1"] .react-bar [aria-label="Modifier"]')!));
  expect(valueOf(chatField())).toBe('enfin :ouf: !');
  expect(pics()).toEqual([[':ouf:', '/media/ouf']]);
});

test('the emoji removed from the room while it is written: back to its text', () => {
  saveDraft(useStore.getState().device.server, 'ABCD-EFGH', 'lea', 'à plus :ouf:');
  render(<Chat />);
  act(() => useStore.setState({ room: { ...useStore.getState().room!, emoji: [] } }));
  expect(pics()).toEqual([]);
  expect(chatField().textContent).toBe('à plus :ouf:');
});
