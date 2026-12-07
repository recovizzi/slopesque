// @vitest-environment happy-dom
// A proposition's publication line in the chat (openspec add-proposals-app, « Ligne de publication d'une
// proposition »): « Léa a publié une proposition : « titre » » drawn as a line of the room, its mentions as the chat
// shows them (mine marked), a button that opens Propositions on it (the apps' request `open`).
import type { MemberView, MessageView } from '@slopesque/shared';
import { act, cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { useStore } from '../../../app/store';
import { NO_APPS } from '../../apps/model';
import { useApps } from '../../apps/store';
import { useAppRequest } from '../../apps/open';
import { proposalDataOf } from '../model';
import { MessageList } from './MessageList';
import { account, roomState } from '../../../testing/room';

const TEXT = 'a publié une proposition : « Des tapis » dans laquelle vous êtes cité @Max';
const line = (data: MessageView['data'], text = TEXT, kind: MessageView['kind'] = 'proposal'): MessageView => ({
  id: 41,
  from: 'lea',
  kind,
  text,
  at: Date.now(),
  reply: null,
  reactions: {},
  media: null,
  preview: null,
  data,
  scope: null,
  editedAt: null,
});
const DATA = {
  proposal: { id: 7, title: 'Des tapis' },
  mentions: [{ id: 'max', at: TEXT.indexOf('@Max'), len: 4 }],
};
function seed(me: string, ...messages: MessageView[]) {
  const room = roomState({
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [
      { id: 'lea', name: 'Léa', hue: 330 },
      { id: 'max', name: 'Max', hue: 200 },
    ] as MemberView[],
    emoji: [],
    scope: '',
    chat: { messages, hasMore: false, start: 'begin', since: null },
  });
  useStore.setState({ account: account({ id: me, name: me }), room });
}

beforeEach(() => {
  localStorage.clear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
});
afterEach(() => {
  cleanup();
  useApps.getState().askClose('proposals');
  useApps.getState().accept();
  useStore.setState({ room: null, account: null });
});

test('the line: the author’s name, the sentence, the mention marked as mine for the one it names', () => {
  seed('max', line(DATA));
  render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  const li = document.querySelector<HTMLElement>('li.msg.sys[data-msg="41"]')!;
  expect(li.textContent).toBe('Léa a publié une proposition : « Des tapis » dans laquelle vous êtes cité @Max');
  expect(li.querySelector('b')!.textContent).toBe('Léa');
  const mention = li.querySelector('.msg-mention')!;
  expect(mention.textContent).toBe('@Max');
  expect(mention.classList.contains('is-me')).toBe(true);
  cleanup();
  seed('lea', line(DATA));
  render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  expect(document.querySelector('.msg-mention')!.classList.contains('is-me')).toBe(false);
});

test('without a mention: only the sentence', () => {
  seed(
    'max',
    line({ proposal: { id: 7, title: 'Des tapis' }, mentions: [] }, 'a publié une proposition : « Des tapis »'),
  );
  render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  expect(document.querySelector('li[data-msg="41"]')!.textContent).toBe('Léa a publié une proposition : « Des tapis »');
  expect(document.querySelector('.msg-mention')).toBeNull();
});

test('a click opens Propositions on it: the app shown, the request `open` with its id', async () => {
  seed('max', line(DATA));
  render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  const taken: unknown[] = [];
  function Taker() {
    useAppRequest('proposals', r => taken.push(r));
    return null;
  }
  render(<Taker />);
  await userEvent.click(screen.getByRole('button', { name: /Léa a publié une proposition/ }));
  expect(useApps.getState().active).toBe('proposals');
  await act(async () => {});
  expect(taken).toEqual([{ open: 7 }]);
});

test('the keyboard opens it too', async () => {
  seed('max', line(DATA));
  render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  screen.getByRole<HTMLButtonElement>('button', { name: /Léa a publié/ }).focus();
  await userEvent.keyboard('{Enter}');
  expect(useApps.getState().active).toBe('proposals');
});

test('its data is read safely: a line without it stays a line of the room, not a button', () => {
  expect(proposalDataOf(line(null))).toBeNull();
  expect(proposalDataOf(line({ proposal: { id: 1.5, title: 'x' } }))).toBeNull();
  expect(proposalDataOf(line({ proposal: { id: 1, title: 'x' }, mentions: 'oops' }))).toEqual({
    proposal: { id: 1, title: 'x' },
    mentions: [],
  });
  seed('max', line(null, 'a publié une proposition : « X »'));
  render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  expect(screen.queryByRole('button', { name: /publié/ })).toBeNull();
});
