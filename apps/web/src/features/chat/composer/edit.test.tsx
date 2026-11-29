// @vitest-environment happy-dom
// Editing my message in the chat (openspec: add-message-edit): the pencil puts the field in edit mode — the bar above
// it shows the message as it is now, the field holds its text, no « + » —; Entrée sends `chat:edit` (never a new
// message) and the draft set aside comes back; ✕ or Échap cancels; answering and editing exclude each other; a refusal
// keeps the edit and says why under the chat.
import type { AccountView, MemberView, MessageView, RoomState } from '@slopesque/shared';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const sent: { ev: string; body: unknown }[] = [];
let answer: { ok: true; value: null } | { ok: false; error: string } = { ok: true, value: null };
vi.mock('../../../app/net', () => ({
  request: (ev: string, body: unknown) => {
    sent.push({ ev, body });
    return Promise.resolve(answer);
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

const msg = (id: number, from: string, text: string) =>
  ({ id, from, kind: 'text', text, at: Date.now() - 10_000, reply: null, reactions: {} }) as MessageView;

beforeEach(() => {
  sent.length = 0;
  answer = { ok: true, value: null };
  const room: Partial<RoomState> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [{ id: 'lea', name: 'Léa', hue: 200 } as MemberView, { id: 'hugo', name: 'Hugo', hue: 30 } as MemberView],
    emoji: [],
    stickers: [],
    scope: '',
    chat: { messages: [msg(1, 'lea', 'on jou ?'), msg(2, 'hugo', 'salut @Léa')], hasMore: false, start: 'begin' },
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

const field = () => screen.getByRole<HTMLInputElement>('textbox');
const barOf = (id: number) => document.querySelector(`[data-msg="${id}"] .react-bar`)!;
const click = (el: Element) => act(() => fireEvent.click(el));
const pencil = () => click(barOf(1).querySelector('[aria-label="Modifier"]')!);
const editBar = () => document.querySelector('.edit-bar');

test('the pencil: the bar shows the message, the field its text; Entrée replaces it; the draft comes back', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  await user.type(field(), 'à plus');
  pencil();
  expect(field().value).toBe('on jou ?');
  expect(field().placeholder).toBe('Modifier ton message…');
  expect(editBar()!.textContent).toContain('Modifier ton message');
  expect(editBar()!.querySelector('.reply-quote')!.textContent).toBe('on jou ?');
  expect(screen.queryByLabelText('Fichier, sticker, GIF, emoji')).toBeNull(); // no « + »
  await user.clear(field());
  await user.type(field(), 'on joue @Hugo ?{Enter}');
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({
    ev: 'chat:edit',
    body: { id: 1, text: 'on joue @Hugo ?', mentions: [{ id: 'hugo', at: 8 }] },
  });
  await vi.waitFor(() => expect(editBar()).toBeNull());
  expect(field().value).toBe('à plus'); // the draft, untouched meanwhile
  expect(screen.getByLabelText('Fichier, sticker, GIF, emoji')).not.toBeNull();
});

test('✕ and Échap cancel the edit, nothing sent; the draft on the device never held the edit', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  await user.type(field(), 'brouillon');
  pencil();
  await user.type(field(), ' modifié');
  expect(JSON.stringify({ ...localStorage })).not.toContain('modifié');
  await user.keyboard('{Escape}');
  expect(editBar()).toBeNull();
  expect(field().value).toBe('brouillon');
  pencil();
  click(screen.getByLabelText('Annuler la modification'));
  expect(editBar()).toBeNull();
  expect(field().value).toBe('brouillon');
  expect(sent).toEqual([]);
});

test('answering and editing exclude each other', () => {
  render(<Chat />);
  click(barOf(2).querySelector('[aria-label="Répondre"]')!);
  expect(document.querySelector('.reply-bar:not(.edit-bar)')).not.toBeNull();
  pencil();
  expect(document.querySelector('.reply-bar:not(.edit-bar)')).toBeNull();
  expect(editBar()).not.toBeNull();
  click(barOf(2).querySelector('[aria-label="Répondre"]')!);
  expect(editBar()).toBeNull();
  expect(document.querySelector('.reply-bar')!.textContent).toContain('Réponse à');
});

test('the bar follows the message as it is now; a refusal keeps the edit and says why', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  pencil();
  act(() => {
    const room = useStore.getState().room!;
    const messages = room.chat.messages.map(m => (m.id === 1 ? { ...m, text: 'on joue ?', editedAt: Date.now() } : m));
    useStore.setState({ room: { ...room, chat: { ...room.chat, messages } } });
  });
  expect(editBar()!.querySelector('.reply-quote')!.textContent).toBe('on joue ?');
  answer = { ok: false, error: 'Ce message ne peut plus être modifié.' };
  await user.type(field(), '!{Enter}');
  await vi.waitFor(() => expect(useStore.getState().note).toBe('Ce message ne peut plus être modifié.'));
  expect(editBar()).not.toBeNull();
  expect(field().value).toBe('on jou ?!');
});

test('an empty text is not sent; « / » is text while editing', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  pencil();
  await user.clear(field());
  await user.keyboard('{Enter}');
  expect(useStore.getState().note).toBe('Le message ne peut pas être vide.');
  await user.type(field(), '/hote{Enter}');
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({ ev: 'chat:edit', body: { id: 1, text: '/hote' } });
});
