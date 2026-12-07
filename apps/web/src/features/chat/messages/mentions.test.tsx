// @vitest-environment happy-dom
// Mentions in the chat's list (openspec: add-mentions): « @name » in the player's colour, his current name after a
// rename, the name written once he is gone; a message that mentions me is marked, not one that mentions another. In a
// quote (a reply's, the reply bar's), the same names as plain text, with no colour. « @everyone » and « @activity »
// in the accent, marking the message when they include me (decision 7); a reply to my message marked too.
import type { MemberView, Mention, MessageView, RoomState } from '@slopesque/shared';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useStore } from '../../../app/store';
import { ReplyBar } from '../composer/Bars';
import { MessageList } from './MessageList';
import { account, roomState } from '../../../testing/room';

const msg = (id: number, from: string, text: string, mentions: Mention[], participants?: string[]) =>
  ({
    id,
    from,
    kind: 'text',
    text,
    at: Date.now(),
    reply: null,
    reactions: {},
    media: null,
    preview: null,
    scope: null,
    editedAt: null,
    data: { mentions, ...(participants ? { participants } : {}) },
  }) as MessageView;
const member = (id: string, name: string, hue: number) => ({ id, name, hue }) as MemberView;
const mention = (id: string, at: number, len: number): Mention => ({ id, at, len });

function seed(members: MemberView[], messages: MessageView[]) {
  const room: Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat'> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members,
    emoji: [],
    scope: '',
    chat: { messages, hasMore: false, start: 'begin', since: null },
  };
  useStore.setState({ account: account({ id: 'hugo', name: 'Hugo' }), room: roomState(room) });
}
afterEach(() => {
  cleanup();
  useStore.setState({ room: null, account: null });
});

const mentionsIn = (li: Element) =>
  [...li.querySelectorAll('.msg-mention')].map(
    s =>
      `${s.textContent}${s.classList.contains('is-me') ? ' (moi)' : ''}${s.classList.contains('is-gone') ? ' (parti)' : ''}${s.classList.contains('is-special') ? ' (groupe)' : ''}`,
  );

test('« @everyone » and « @activity »: in the accent, the message marked when they include me, never my own', () => {
  const everyone = (at: number): Mention => ({ special: 'everyone', at, len: 9 }),
    activity = (at: number): Mention => ({ special: 'activity', at, len: 9 });
  seed(
    [member('lea', 'Léa', 200), member('hugo', 'Hugo', 30)],
    [
      msg(1, 'lea', '@everyone on joue ?', [everyone(0)]),
      msg(2, 'lea', '@activity à vous', [activity(0)], ['hugo']),
      msg(3, 'lea', '@activity à vous', [activity(0)], ['zoe']),
      msg(4, 'hugo', '@everyone moi', [everyone(0)]),
    ],
  );
  const { container } = render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  const lines = [...container.querySelectorAll('li.msg:not(.sys)')];
  expect(lines.map(li => li.classList.contains('is-mention'))).toEqual([true, true, false, false]);
  expect(lines.map(li => mentionsIn(li)[0])).toEqual([
    '@everyone (moi) (groupe)',
    '@activity (moi) (groupe)',
    '@activity (groupe)',
    '@everyone (groupe)',
  ]);
  expect(lines[0]!.querySelector<HTMLElement>('.msg-mention')!.style.getPropertyValue('--mention-color')).toBe('');
});

test('a mention of me marks the message; the names follow a rename; a gone player keeps the name written', () => {
  const members = [member('lea', 'Léa', 200), member('hugo', 'Hugo', 30)];
  seed(members, [
    msg(1, 'lea', 'salut @Hugo !', [{ id: 'hugo', at: 6, len: 5 }]),
    msg(2, 'hugo', 'coucou @Léa et @Zoé', [
      { id: 'lea', at: 7, len: 4 },
      { id: 'zoe', at: 15, len: 4 },
    ]),
  ]);
  const { container } = render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  const [first, second] = [...container.querySelectorAll('li.msg:not(.sys)')];
  expect(first!.classList.contains('is-mention')).toBe(true);
  expect(second!.classList.contains('is-mention')).toBe(false); // mine, and not about me
  expect(mentionsIn(first!)).toEqual(['@Hugo (moi)']);
  expect(mentionsIn(second!)).toEqual(['@Léa', '@Zoé (parti)']);
  expect(first!.querySelector('.msg-body')!.textContent).toContain('salut @Hugo !');
  expect(first!.querySelector<HTMLElement>('.msg-mention')!.style.getPropertyValue('--mention-color')).not.toBe('');
  expect(second!.querySelector<HTMLElement>('.is-gone')!.style.getPropertyValue('--mention-color')).toBe('');

  act(() => {
    const room = useStore.getState().room!;
    useStore.setState({ room: { ...room, members: [member('lea', 'Léa', 200), member('hugo', 'Hugues', 30)] } });
  });
  expect(mentionsIn(container.querySelector('li.msg:not(.sys)')!)).toEqual(['@Hugues (moi)']);
  expect(container.querySelector('li.msg:not(.sys) .msg-body')!.textContent).toContain('salut @Hugues !');
});

const reply = (id: number, from: string, quoted: number, text: string, mentions: Mention[] = []) =>
  ({
    ...msg(id, from, 'moi ?', []),
    data: null,
    reply: { id: quoted, from: 'lea', text, kind: 'text', gone: false, mentions },
  }) as MessageView;
const quoteIn = (li: Element) => li.querySelector('.reply-ref .reply-quote')!;

test('a quote follows a rename too: the current name, or the name written once gone, as plain text (no colour)', () => {
  // the quoted message is not loaded: the quote's own mentions (kept by the server) are read
  seed(
    [member('lea', 'Léa', 200), member('hugo', 'Hugues', 30)],
    [
      reply(5, 'hugo', 4, 'salut @Hugo et @Zoé @everyone', [
        mention('hugo', 6, 5),
        mention('zoe', 15, 4),
        { special: 'everyone', at: 20, len: 9 },
      ]),
    ],
  );
  const { container } = render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  const q = quoteIn(container.querySelector('li.msg.is-reply')!);
  expect(q.textContent).toBe('salut @Hugues et @Zoé @everyone');
  expect(q.querySelector('.msg-mention, [style]')).toBeNull(); // no colour, no mark: a quote
  act(() => {
    const room = useStore.getState().room!;
    useStore.setState({ room: { ...room, members: [member('lea', 'Léa', 200), member('hugo', 'Hugo B', 30)] } });
  });
  expect(quoteIn(container.querySelector('li.msg.is-reply')!).textContent).toBe('salut @Hugo B et @Zoé @everyone');
});

test('a quote that kept no mention shows its text as written; the reply bar resolves its message', () => {
  const members = [member('lea', 'Léa', 200), member('hugo', 'Hugues', 30)];
  seed(members, [reply(5, 'hugo', 4, 'salut @Hugo')]);
  const { container } = render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  expect(quoteIn(container.querySelector('li.msg.is-reply')!).textContent).toBe('salut @Hugo');
  cleanup();
  const m = msg(4, 'lea', 'salut @Hugo !', [mention('hugo', 6, 5)]);
  const bar = render(
    <ReplyBar m={m} members={new Map(members.map(x => [x.id, x]))} me="hugo" custom={[]} onCancel={() => {}} />,
  ).container.querySelector('.reply-quote')!;
  expect(bar.textContent).toBe('salut @Hugues !');
  expect(bar.querySelector('.msg-mention, [style]')).toBeNull();
});

test('a reply to my message is marked like a mention of me; a reply to someone else, or my own reply, is not', () => {
  const answer = (id: number, from: string, quotedFrom: string) =>
    ({
      ...msg(id, from, `réponse ${id}`, []),
      reply: {
        id: 1,
        from: quotedFrom,
        text: 'qui joue ?',
        kind: 'text',
        gone: false,
        expired: false,
        removed: false,
        mentions: [],
      },
    }) as MessageView;
  seed(
    [member('lea', 'Léa', 200), member('hugo', 'Hugo', 30)],
    [answer(2, 'lea', 'hugo'), answer(3, 'lea', 'zoe'), answer(4, 'hugo', 'hugo')],
  );
  const { container } = render(<MessageList custom={[]} onReply={() => {}} onEdit={() => {}} />);
  const lines = [...container.querySelectorAll('li.msg:not(.sys)')];
  expect(lines.map(li => li.classList.contains('is-mention'))).toEqual([true, false, false]);
});
