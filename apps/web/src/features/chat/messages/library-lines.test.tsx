// @vitest-environment happy-dom
// What the room's library changes in the chat's list (openspec add-stickers-app): a message of one to three emoji only
// shown larger (BIG_EMOJI_MAX), standard or the room's; the line of a rename or a deletion shows its names as text —
// never the room's emoji, though one of them exists —, the other emoji of a line of the room as pictures.
import type { AccountView, EmojiView, MemberView, MessageView, RoomState } from '@slopesque/shared';
import { withLiterals } from '@slopesque/shared';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useStore } from '../../../app/store';
import { BIG_EMOJI_MAX, type CustomEmoji } from '../../../lib/emoji';
import { MessageList } from './MessageList';

let id = 0;
const msg = (from: string | null, text: string, data: MessageView['data'] = null): MessageView => ({
  id: ++id,
  from,
  kind: from ? 'text' : 'system',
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
const CUSTOM: CustomEmoji[] = ['pfiou', 'ouf'].map(name => ({ name, url: `/media/${name}`, by: 'lea' }));
const list = () => render(<MessageList custom={CUSTOM} onReply={() => {}} onEdit={() => {}} />);

function seed(messages: MessageView[]) {
  const room = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [{ id: 'lea', name: 'Léa', hue: 30 } as MemberView],
    emoji: CUSTOM as EmojiView[],
    scope: '',
    chat: { messages, hasMore: false, start: 'begin', since: null },
  } as Partial<RoomState> as RoomState;
  useStore.setState({ account: { id: 'lea', name: 'Léa' } as AccountView, room });
}
afterEach(() => {
  cleanup();
  useStore.setState({ room: null, account: null });
});

const line = (text: string) =>
  [...document.querySelectorAll<HTMLElement>('ul.chat > li')].find(li => li.textContent?.includes(text))!;

test('one, two or three emoji alone: larger; four, or a word with them: as usual', () => {
  expect(BIG_EMOJI_MAX).toBe(3);
  seed([
    msg('lea', '😂'),
    msg('lea', ':pfiou: 👍'),
    msg('lea', '😂 :pfiou: 😂'),
    msg('lea', '😂😂😂😂'),
    msg('lea', 'bravo :pfiou:'),
  ]);
  list();
  const big = [...document.querySelectorAll('.msg-big')];
  expect(big).toHaveLength(3);
  expect(big[2]!.querySelector('img.emoji-custom')).toBeTruthy();
  expect(big[1]!.querySelector('img.emoji-custom')).toBeTruthy();
  expect(line('bravo').querySelector('.msg-big')).toBeNull();
});

test('a rename’s line: both names as text, never pictures; the add’s line keeps its emoji', () => {
  const renamed = withLiterals(['Léa a renommé ', { literal: ':ouf:' }, ' en ', { literal: ':pfiou:' }]);
  const removed = withLiterals(["Léa a supprimé l'emoji ", { literal: ':ouf:' }]);
  seed([
    msg(null, renamed.text, { literal: renamed.literal }),
    msg(null, removed.text, { literal: removed.literal }),
    msg(null, "Léa a ajouté l'emoji :pfiou: pour tout le salon."),
  ]);
  list();
  expect(line('renommé').textContent).toContain('Léa a renommé :ouf: en :pfiou:');
  expect(line('renommé').querySelector('img')).toBeNull();
  expect(line('supprimé').textContent).toContain("Léa a supprimé l'emoji :ouf:");
  expect(line('supprimé').querySelector('img')).toBeNull();
  expect(line('ajouté').querySelector('img.emoji-custom')).toBeTruthy();
});
