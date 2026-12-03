// @vitest-environment happy-dom
// Editing my message in the chat (openspec: add-message-edit): the pencil puts the field in edit mode — the bar above
// it shows the message as it is now, the field holds its text, the « + » adds emoji only —; Entrée sends `chat:edit`
// (never a new message) and the draft set aside comes back; ✕ or Échap cancels; answering and editing exclude each
// other; a refusal keeps the edit and says why under the chat; a picture's message: its picture taken off (« Remettre »
// until sent), never replaced; a file dropped meanwhile refused.
import type { AccountView, MemberView, MessageView, RoomState } from '@slopesque/shared';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { chatField, valueOf } from './field.testing';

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
const { ONLY_EMOJI } = await import('./PlusMenu');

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
    chat: {
      messages: [msg(1, 'lea', 'on jou ?'), msg(2, 'hugo', 'salut @Léa')],
      hasMore: false,
      start: 'begin',
      since: null,
    },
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

const field = chatField;
const barOf = (id: number) => document.querySelector(`[data-msg="${id}"] .react-bar`)!;
const click = (el: Element) => act(() => fireEvent.click(el));
const pencil = () => click(barOf(1).querySelector('[aria-label="Modifier"]')!);
const editBar = () => document.querySelector('.edit-bar');

test('the pencil: the bar shows the message, the field its text; Entrée replaces it; the draft comes back', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  await user.type(field(), 'à plus');
  pencil();
  expect(valueOf(field())).toBe('on jou ?');
  expect(field().getAttribute('aria-placeholder')).toBe('Modifier ton message…');
  expect(editBar()!.textContent).toContain('Modifier ton message');
  expect(editBar()!.querySelector('.reply-quote')!.textContent).toBe('on jou ?');
  await user.clear(field());
  await user.type(field(), 'on joue @Hugo ?{Enter}');
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({
    ev: 'chat:edit',
    body: { id: 1, text: 'on joue @Hugo ?', mentions: [{ id: 'hugo', at: 8 }], removeMedia: false },
  });
  await vi.waitFor(() => expect(editBar()).toBeNull());
  expect(valueOf(field())).toBe('à plus'); // the draft, untouched meanwhile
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
  expect(valueOf(field())).toBe('brouillon');
  pencil();
  click(screen.getByLabelText('Annuler la modification'));
  expect(editBar()).toBeNull();
  expect(valueOf(field())).toBe('brouillon');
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
  expect(valueOf(field())).toBe('on jou ?!');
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
  expect(sent[0]).toEqual({ ev: 'chat:edit', body: { id: 1, text: '/hote', mentions: [], removeMedia: false } });
});

/** Léa's picture without text (`kind`), added to the chat: its id. */
function withPicture(kind: 'image' | 'sticker' | 'gif' = 'image') {
  const room = useStore.getState().room!;
  const pic = { ...msg(3, 'lea', ''), kind: 'media', media: { kind, src: 'https://x.test/media/3', w: 4, h: 3 } };
  useStore.setState({
    room: { ...room, chat: { ...room.chat, messages: [...room.chat.messages, pic as MessageView] } },
  });
  return 3;
}

test('the « + » while editing: Emoji only, Fichier / Sticker / GIF disabled, saying why', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  pencil();
  await user.click(screen.getByLabelText('Fichier, sticker, GIF, emoji'));
  for (const name of ['Fichier', 'Sticker', 'GIF']) {
    const item = screen.getByRole('menuitem', { name });
    expect(item.getAttribute('aria-disabled')).toBe('true');
    expect(item.dataset.tip).toBe(ONLY_EMOJI);
  }
  const emoji = screen.getByRole('menuitem', { name: 'Emoji' });
  expect(emoji.getAttribute('aria-disabled')).toBeNull();
  await user.click(screen.getByRole('menuitem', { name: 'Sticker' }));
  expect(document.querySelector('.chat-panel.stickers')).toBeNull(); // nothing opened
  expect(editBar()).not.toBeNull();
});

test('a picture alone: editable, taken off (put back by the arrow in the same corner until sent) and sent with the text', async () => {
  const user = userEvent.setup();
  const id = withPicture();
  render(<Chat />);
  click(barOf(id).querySelector('[aria-label="Modifier"]')!);
  expect(valueOf(field())).toBe('');
  const take = screen.getByRole('button', { name: "Retirer l'image" });
  expect(editBar()!.querySelector('.edit-thumb img')!.getAttribute('src')).toBe('https://x.test/media/3');
  click(take);
  // an empty picture in its place, the arrow back in the same corner (its name in the tooltip), the edit's ✕ beside
  const back = screen.getByRole('button', { name: "Remettre l'image" });
  expect(back.closest('.edit-thumb.is-removed')).not.toBeNull();
  expect(back.getAttribute('data-tip')).toBe("Remettre l'image");
  expect(editBar()!.querySelector('.edit-thumb img')).toBeNull();
  expect(screen.getByRole('button', { name: 'Annuler la modification' })).not.toBeNull();
  click(back);
  expect(editBar()!.querySelector('.edit-thumb.is-removed')).toBeNull();
  click(screen.getByRole('button', { name: "Retirer l'image" }));
  await user.keyboard('{Enter}'); // the field focused: an empty text, the picture taken off
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({ ev: 'chat:edit', body: { id, text: '', mentions: [], removeMedia: true } });
  await vi.waitFor(() => expect(editBar()).toBeNull());
});

test('a picture’s text added, the picture kept: no removal (false); a sticker and a GIF are named so', async () => {
  const user = userEvent.setup();
  const id = withPicture('sticker');
  render(<Chat />);
  click(barOf(id).querySelector('[aria-label="Modifier"]')!);
  expect(screen.getByRole('button', { name: 'Retirer le sticker' })).not.toBeNull();
  await user.type(field(), 'bravo{Enter}');
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({ ev: 'chat:edit', body: { id, text: 'bravo', mentions: [], removeMedia: false } });
  cleanup();
  render(<Chat />);
  const room = useStore.getState().room!;
  const messages = room.chat.messages.map(m =>
    m.id === id ? { ...m, media: { ...m.media!, kind: 'gif' as const } } : m,
  );
  act(() => useStore.setState({ room: { ...room, chat: { ...room.chat, messages } } }));
  click(barOf(id).querySelector('[aria-label="Modifier"]')!);
  expect(screen.getByRole('button', { name: 'Retirer le GIF' })).not.toBeNull();
});

test('a file dropped while editing is refused: the edit goes on, nothing waits', () => {
  render(<Chat />);
  pencil();
  const file = new File(['x'], 'photo.png', { type: 'image/png' });
  act(() => {
    fireEvent.drop(document.querySelector('[data-dropzone]')!, { dataTransfer: { types: ['Files'], files: [file] } });
  });
  expect(useStore.getState().note).toBe(
    "Pendant une modification, seuls les emoji s'ajoutent : envoie l'image dans un nouveau message.",
  );
  expect(editBar()).not.toBeNull();
  expect(valueOf(field())).toBe('on jou ?');
  expect(document.querySelector('.chat-panel.upload')).toBeNull();
});

test('↑ in the empty field edits my last message still editable; not with a text, a reply open, or none left', async () => {
  const user = userEvent.setup();
  const setMessages = (messages: MessageView[]) =>
    act(() => {
      const room = useStore.getState().room!;
      useStore.setState({ room: { ...room, chat: { ...room.chat, messages } } });
    });
  setMessages([msg(1, 'lea', 'on jou ?'), msg(3, 'lea', 'deuxième'), msg(2, 'hugo', 'salut @Léa')]);
  render(<Chat />);
  await user.click(field());
  await user.keyboard('{ArrowUp}');
  expect(editBar()!.querySelector('.reply-quote')!.textContent).toBe('deuxième'); // mine, the latest
  expect(valueOf(field())).toBe('deuxième');
  await user.keyboard('{Escape}');
  await user.type(field(), 'x{ArrowUp}');
  expect(editBar()).toBeNull(); // a text in the field: the caret's arrow
  await user.clear(field());
  click(barOf(2).querySelector('[aria-label="Répondre"]')!);
  await user.click(field());
  await user.keyboard('{ArrowUp}');
  expect(editBar()).toBeNull(); // a reply open
  await user.keyboard('{Escape}');
  setMessages([{ ...msg(1, 'lea', 'on jou ?'), at: Date.now() - 6 * 60_000 }, msg(2, 'hugo', 'salut')]);
  await user.keyboard('{ArrowUp}');
  expect(editBar()).toBeNull(); // 6 minutes old: none left
  expect(sent).toEqual([]);
});
