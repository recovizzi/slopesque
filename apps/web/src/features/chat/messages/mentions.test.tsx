// @vitest-environment happy-dom
// Mentions in the chat's list (openspec: add-mentions): « @name » in the player's colour, his current name after a
// rename, the name written once he is gone; a message that mentions me is marked, not one that mentions another.
import type { AccountView, MemberView, MessageView, RoomState } from '@slopesque/shared';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useStore } from '../../../app/store';
import { MessageList } from './MessageList';

const msg = (id: number, from: string, text: string, mentions: { id: string; at: number; len: number }[]) =>
  ({ id, from, kind: 'text', text, at: Date.now(), reply: null, reactions: {}, data: { mentions } }) as MessageView;
const member = (id: string, name: string, hue: number) => ({ id, name, hue }) as MemberView;

function seed(members: MemberView[], messages: MessageView[]) {
  const room: Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat'> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members,
    emoji: [],
    scope: '',
    chat: { messages, hasMore: false, start: 'begin' },
  };
  useStore.setState({ account: { id: 'hugo', name: 'Hugo' } as AccountView, room: room as RoomState });
}
afterEach(() => {
  cleanup();
  useStore.setState({ room: null, account: null });
});

const mentionsIn = (li: Element) =>
  [...li.querySelectorAll('.msg-mention')].map(
    s =>
      `${s.textContent}${s.classList.contains('is-me') ? ' (moi)' : ''}${s.classList.contains('is-gone') ? ' (parti)' : ''}`,
  );

test('a mention of me marks the message; the names follow a rename; a gone player keeps the name written', () => {
  const members = [member('lea', 'Léa', 200), member('hugo', 'Hugo', 30)];
  seed(members, [
    msg(1, 'lea', 'salut @Hugo !', [{ id: 'hugo', at: 6, len: 5 }]),
    msg(2, 'hugo', 'coucou @Léa et @Zoé', [
      { id: 'lea', at: 7, len: 4 },
      { id: 'zoe', at: 15, len: 4 },
    ]),
  ]);
  const { container } = render(<MessageList custom={[]} onReply={() => {}} />);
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
