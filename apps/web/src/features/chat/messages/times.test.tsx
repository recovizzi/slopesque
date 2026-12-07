// @vitest-environment happy-dom
// The chat's separators and times, drawn by the list (openspec: add-message-times): each period once, before its first
// line; one time under a group's last message; a gap of 5 min, another player or a line of the room starts a group;
// at midnight the labels follow, without a new message. Older lines can't be made by the e2e test (the server dates
// each message): they are here.
import type { MemberView, MessageView, RoomState } from '@slopesque/shared';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { MessageList } from './MessageList';
import { account, roomState } from '../../../testing/room';

const at = (d: number, h = 0, m = 0, s = 0) => new Date(2026, 10, d, h, m, s).getTime();
const NOW = at(28, 15, 0); // Saturday 28 November 2026, 15:00

let id = 0;
const msg = (from: string | null, when: number, text: string): MessageView => ({
  id: ++id,
  from,
  kind: from ? 'text' : 'system',
  text,
  at: when,
  reply: null,
  reactions: {},
  media: null,
  preview: null,
  data: null,
  scope: null,
  editedAt: null,
});
const member = (mid: string, name: string) => ({ id: mid, name, hue: 30 }) as MemberView;

/** The parts of the room the list reads (the rest of a RoomState is no business of the chat's). */
type ChatRoom = Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat'>;

function seed(messages: MessageView[]) {
  const room: ChatRoom = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [member('lea', 'Léa'), member('hugo', 'Hugo')],
    emoji: [],
    scope: '',
    chat: { messages, hasMore: false, start: 'begin', since: null },
  };
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }), room: roomState(room) });
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  useStore.setState({ room: null, account: null });
});

/** The list as text: « — label » for a separator, the message's text and « @time » under it. */
function lines(container: HTMLElement) {
  return [...container.querySelectorAll('ul.chat > li')].map(li => {
    const sep = li.querySelector('[role="separator"]');
    if (sep) return `— ${sep.getAttribute('aria-label')}`;
    if (li.classList.contains('chat-start')) return li.textContent;
    const time = li.querySelector('time.msg-time');
    const text = li.querySelector('.msg-body > span:last-child, :scope > span')?.textContent ?? '';
    return time ? `${text} @${time.textContent}` : text;
  });
}

test('each period once, the times under each group, the boundaries', () => {
  seed([
    msg('lea', at(19, 10, 0), 'il y a 9 jours'),
    msg(null, at(25, 9, 0), 'Hugo rejoint le salon.'),
    msg('lea', at(27, 23, 59), 'avant minuit'),
    msg('lea', at(28, 0, 0), 'à minuit'),
    msg('lea', at(28, 14, 30), 'un'),
    msg('lea', at(28, 14, 34), 'deux'),
    msg('lea', at(28, 14, 39), 'cinq minutes après'),
    msg('hugo', at(28, 14, 40), 'Hugo répond'),
    msg('hugo', at(28, 14, 41), 'Hugo encore'),
    msg(null, at(28, 14, 42), 'Léa passe à Sondage.'),
    msg('hugo', at(28, 14, 43), 'après la ligne du salon'),
  ]);
  const { container } = render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  expect(lines(container)).toEqual([
    'Début de la conversation',
    '— Le mois dernier',
    'il y a 9 jours @10:00',
    '— La semaine dernière',
    'Hugo rejoint le salon.',
    '— Hier',
    'avant minuit @23:59',
    "— Aujourd'hui",
    'à minuit @00:00',
    'un',
    'deux @14:34',
    'cinq minutes après @14:39',
    'Hugo répond',
    'Hugo encore @14:41',
    'Léa passe à Sondage.',
    'après la ligne du salon @14:43',
  ]);
  const time = container.querySelector('time.msg-time')!;
  expect(time.getAttribute('dateTime')).toBe(new Date(at(19, 10, 0)).toISOString());
  expect(time.getAttribute('data-tip')).toBe('jeudi 19 novembre 2026 à 10:00');
  expect(document.getElementById(time.getAttribute('aria-describedby')!)?.textContent).toBe(
    'jeudi 19 novembre 2026 à 10:00',
  );
});

test('at midnight the labels follow, the list open; a new message starts « Aujourd’hui »', () => {
  seed([msg('lea', at(28, 23, 58), 'tard')]);
  vi.setSystemTime(at(28, 23, 58, 30));
  const { container } = render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  expect(lines(container)).toEqual(['Début de la conversation', "— Aujourd'hui", 'tard @23:58']);
  act(() => void vi.advanceTimersByTime(3 * 60_000)); // 00:01:30
  expect(lines(container)).toEqual(['Début de la conversation', '— Hier', 'tard @23:58']);
  act(() => {
    const chat = useStore.getState().room!.chat;
    useStore.setState({
      room: {
        ...useStore.getState().room!,
        chat: { ...chat, messages: [...chat.messages, msg('lea', at(29, 0, 1), 'tôt')] },
      },
    });
  });
  expect(lines(container)).toEqual([
    'Début de la conversation',
    '— Hier',
    'tard @23:58',
    "— Aujourd'hui",
    'tôt @00:01',
  ]);
});
