// @vitest-environment happy-dom
// Answering a message from the chat's field (openspec: chat-activity; add-richtext-app, « Répondre » in a document's
// reader): « Répondre » shows the message above the field and focuses it at once; ✕ or Échap ends the reply; a message
// sent carries the reply and ends it; a reply asked from elsewhere before the chat is mounted waits in its field,
// focused; the pencil focuses the field, the caret after the message's text.
import type { MessageView } from '@slopesque/shared';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { caretOf, chatField, valueOf } from './field.testing';
import { account, member, roomState } from '../../../testing/room';
import { resetNet, sent } from '../../../testing/net';

vi.mock('../../../app/net', () => import('../../../testing/net').then(m => m.fakeNet));
vi.mock('../../../lib/emoji', async orig => ({
  ...(await orig<typeof import('../../../lib/emoji')>()),
  loadCodes: () => Promise.resolve(),
}));

const { useStore } = await import('../../../app/store');
const { Chat } = await import('../Chat');
const { replyInChat } = await import('../insert');

const msg = (id: number, from: string, text: string) =>
  ({ id, from, kind: 'text', text, at: Date.now() - 10_000, reply: null, reactions: {} }) as MessageView;

beforeEach(() => {
  resetNet();
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState({
      room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
      members: [member({ id: 'lea', name: 'Léa', hue: 200 }), member({ id: 'hugo', name: 'Hugo', hue: 30 })],
      emoji: [],
      stickers: [],
      scope: '',
      chat: {
        messages: [msg(1, 'lea', 'on jou ?'), msg(2, 'hugo', 'salut')],
        more: false,
        start: 'begin',
        after: null,
      },
    }),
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
const replyBar = () => document.querySelector('.reply-bar:not(.edit-bar)');
const answer = (id: number) =>
  act(() => fireEvent.click(document.querySelector(`[data-msg="${id}"] .react-bar [aria-label="Répondre"]`)!));
const frame = () => act(() => new Promise<void>(done => requestAnimationFrame(() => done())));

test('« Répondre »: the bar above the field, the field focused at once; Échap ends it, then ✕', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  answer(2);
  expect(replyBar()!.textContent).toContain('Réponse à');
  expect(document.activeElement).toBe(field());
  expect(field().getAttribute('aria-placeholder')).toBe('Ta réponse…');
  await user.keyboard('{Escape}');
  expect(replyBar()).toBeNull();
  answer(2);
  act(() => fireEvent.click(replyBar()!.querySelector('button')!));
  expect(replyBar()).toBeNull();
});

test('a message sent carries the reply, which ends', async () => {
  const user = userEvent.setup();
  render(<Chat />);
  answer(2);
  await user.type(field(), 'oui{Enter}');
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toMatchObject({ ev: 'chat:send', body: { text: 'oui', replyTo: 2 } });
  await vi.waitFor(() => expect(replyBar()).toBeNull());
});

test('a reply asked from elsewhere before the chat is mounted: it waits in the field, focused', async () => {
  replyInChat(msg(2, 'hugo', 'salut'));
  render(<Chat />);
  await frame();
  expect(replyBar()!.textContent).toContain('salut');
  expect(document.activeElement).toBe(field());
});

test('the pencil: the field holds the text, focused a frame later, the caret at its end', async () => {
  render(<Chat />);
  act(() => fireEvent.click(document.querySelector('[data-msg="1"] .react-bar [aria-label="Modifier"]')!));
  await frame();
  expect(valueOf(field())).toBe('on jou ?');
  expect(document.activeElement).toBe(field());
  expect(caretOf(field())).toBe('on jou ?'.length);
  expect(screen.queryByText('Réponse à')).toBeNull();
});
