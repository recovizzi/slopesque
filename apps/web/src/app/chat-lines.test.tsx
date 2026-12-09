// @vitest-environment happy-dom
// The chat's kinds of line as the app loads them (chat-lines.ts): each in the chat's own `<li class="msg" data-msg>`
// with the classes of its kind — a vote and a poll open, a change of social credit, a proposition's publication and a
// line of the room (`.sys`), a document's card in a player's bubble —; a quote of a document says « Texte riche »; my
// document is edited in its app, not in the chat's field.
import type { ChatPollView } from '@slopesque/shared';
import { render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useStore } from './store';
import { editElsewhere } from '../features/chat/messages/lines';
import { MessageList } from '../features/chat/messages/MessageList';
import { fullQuoteParts, quoteParts } from '../features/chat/model';
import { account, member, message, roomState, vote } from '../testing/room';
import './chat-lines';

const poll: ChatPollView = {
  poll: { kind: 'choices', question: 'Où on mange ?', choices: ['Pizzeria', 'Japonais'], pictures: [] },
  author: 'hugo',
  secret: false,
  seconds: 300,
  deadline: Date.now() + 200_000,
  min: 2,
  count: 0,
  answered: [],
  mine: null,
  closed: false,
  validated: false,
  answers: null,
  outcome: null,
};
const doc = { doc: { v: 1 as const, title: 'Règles', content: [] }, pictures: {}, mentions: [], participants: [] };
const credit = { by: 'hugo', to: 'lea', delta: 5, tier: 't', words: 'w' };
const proposal = { proposal: { id: 7, title: 'Des tapis' }, mentions: [] };
const LINES = [
  message({ id: 1, text: 'salut' }),
  message({ id: 2, from: 'hugo', kind: 'vote', data: { vote: vote({ voters: ['lea', 'hugo'] }) } }),
  message({ id: 3, from: 'hugo', kind: 'poll', text: 'Où on mange ?', data: { chatPoll: poll } }),
  message({ id: 4, from: null, kind: 'credit', data: credit }),
  message({ id: 5, kind: 'proposal', text: 'a publié une proposition : « Des tapis »', data: proposal }),
  message({ id: 6, kind: 'doc', text: 'Règles', data: doc }),
  message({ id: 7, from: null, kind: 'system', text: 'Le serveur a redémarré : vote annulé.' }),
];

afterEach(() => useStore.setState({ room: null, account: null }));

test('each kind in the chat’s line, with the classes of its kind', () => {
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState({
      members: [member({ id: 'lea', name: 'Léa' }), member({ id: 'hugo', name: 'Hugo' })],
      chat: { messages: LINES, more: false, start: 'begin', after: null },
    }),
  });
  const { container } = render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  const line = (id: number) => container.querySelector<HTMLElement>(`ul > li[data-msg="${id}"]`)!;
  expect(line(1).className).toBe('msg');
  expect(line(1).querySelector('.msg-body')).not.toBeNull();
  expect(line(2).className).toBe('msg vote is-open');
  expect(line(2).querySelector('.vote-panel')).not.toBeNull();
  expect(line(3).className).toBe('msg chat-poll is-open');
  expect(line(3).querySelector('.chat-poll-panel')).not.toBeNull();
  expect(line(4).className).toBe('msg credit');
  expect(line(4).querySelector('.credit-card')).not.toBeNull();
  expect(line(5).className).toBe('msg sys');
  expect(line(5).querySelector('button.msg-proposal')).not.toBeNull();
  expect(line(6).className).toBe('msg has-doc');
  expect(line(6).querySelector('.msg-body .rt-card')).not.toBeNull();
  expect(line(7).className).toBe('msg sys');
  expect(line(7).textContent).toBe('Le serveur a redémarré : vote annulé.');
});

test('a document: quoted as « Texte riche » and its title, edited in its app', () => {
  const said = [
    { kind: 'plain', text: 'Texte riche' },
    { kind: 'plain', text: ' · ' },
    { kind: 'text', text: 'Règles' },
  ];
  expect(quoteParts({ kind: 'doc', text: 'Règles' })).toEqual(said);
  expect(fullQuoteParts({ kind: 'doc', text: 'Règles' })).toEqual(said);
  expect(editElsewhere(LINES[5]!)).not.toBeNull();
  expect(editElsewhere(LINES[0]!)).toBeNull();
});
