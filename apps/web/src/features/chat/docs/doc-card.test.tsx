// @vitest-environment happy-dom
// A document in the chat (openspec: add-richtext-app, « Document dans le chat », « Lire un document en entier »): its
// card in the list (title, « Texte riche · N caractères · 1 image », its first lines, the thumbnail, marked when it
// mentions me), « Lire en entier » opening the reader (the whole document, its checkbox read only), « Modifier ·
// encore N min » for its author within 15 minutes only, the pencil of its bar gone after 15 minutes; a table counted in the summary, its beginning in the card, its merged cells in the reader.
import { DOC_EDIT_WINDOW, type MessageOf, type MessageView, type RichDoc, type RoomState } from '@slopesque/shared';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { MessageList } from '../messages/MessageList';
import { DocReaderHost } from '../../richtext/reader/DocReader';
import { closeReader, useDocReader } from '../../richtext/reader/store';
import { account, member, roomState } from '../../../testing/room';
import './doc-line';

const NOW = new Date(2026, 11, 3, 14, 35).getTime();
const PIC = '0b7c6a1e-1111-4222-8333-944455566677';
const text = (t: string) => ({ type: 'text' as const, text: t, marks: [] });
const doc: RichDoc = {
  v: 1,
  title: 'Règles',
  content: [
    { type: 'heading', attrs: { level: 1, align: null }, content: [text('Programme')] },
    {
      type: 'paragraph',
      attrs: { align: null },
      content: [text('On joue avec '), { type: 'mention', attrs: { id: 'hugo', label: 'Hugo' } }],
    },
    {
      type: 'taskList',
      content: [
        {
          type: 'taskItem',
          attrs: { checked: true },
          content: [{ type: 'paragraph', attrs: { align: null }, content: [text('à boire')] }],
        },
      ],
    },
    { type: 'media', attrs: { kind: 'image', ref: PIC, gif: null, size: 'm', align: 'left', caption: null } },
  ],
};
const docMsg = (id: number, from: string, ago: number): MessageOf<'doc'> => ({
  id,
  from,
  kind: 'doc',
  text: 'Règles',
  at: NOW - ago,
  reply: null,
  reactions: {},
  scope: null,
  editedAt: null,
  media: null,
  preview: null,
  data: {
    doc,
    pictures: { [PIC]: { src: 'https://x/p.webp', full: null, w: 640, h: 400, animated: false } },
    mentions: [{ id: 'hugo', at: 0, len: 5 }],
    participants: [],
  },
});

function seed(me: string, messages: MessageView[]) {
  const room: Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat'> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [member({ id: 'lea', name: 'Léa', hue: 200 }), member({ id: 'hugo', name: 'Hugo', hue: 30 })],
    emoji: [],
    scope: '',
    chat: { messages, more: false, start: 'begin', after: null },
  };
  useStore.setState({ account: account({ id: me, name: me }), room: roomState(room), clockSkew: 0 });
}
const list = () => (
  <>
    <MessageList custom={[]} onEdit={() => undefined} onReply={() => undefined} />
    <DocReaderHost />
  </>
);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  closeReader();
  vi.useRealTimers();
  useStore.setState({ room: null, account: null, clockSkew: 0 });
});

test('the card: title, summary, first lines, thumbnail, marked when it mentions me; « Lire en entier »', () => {
  seed('hugo', [docMsg(1, 'lea', 60_000)]);
  const { container } = render(list());
  const card = container.querySelector('[data-msg="1"] .rt-card')!;
  expect(card.querySelector('.rt-card-title')!.textContent).toBe('Règles');
  expect(card.querySelector('.rt-card-meta')!.textContent).toMatch(/^Texte riche · \d+ caractères · 1 image$/);
  expect(card.querySelector('.rt-card-text')!.textContent).toContain('Programme');
  expect(card.querySelector('img.rt-thumb')!.getAttribute('src')).toBe('https://x/p.webp');
  expect(container.querySelector('[data-msg="1"]')!.classList.contains('is-mention')).toBe(true);
  expect(card.textContent).not.toContain('Modifier');
  act(() => (card.querySelector('.rt-card-actions button') as HTMLButtonElement).click());
  expect(useDocReader.getState().target).toEqual({ kind: 'read', source: 'chat', key: { room: 'ABCD-EFGH', id: 1 } });
  const reader = document.querySelector('.rt-reader')!;
  expect(reader.querySelector('.rt-title')!.textContent).toBe('Règles');
  expect((reader.querySelector('.rt-task input') as HTMLInputElement).disabled).toBe(true);
});

test('« Modifier · encore N min » for its author within 15 minutes, gone after', () => {
  seed('lea', [docMsg(1, 'lea', 60_000), docMsg(2, 'lea', DOC_EDIT_WINDOW + 1000)]);
  const { container } = render(list());
  expect(container.querySelector('[data-msg="1"] .rt-card-actions')!.textContent).toContain('Modifier · encore 14 min');
  expect(container.querySelector('[data-msg="2"] .rt-card-actions')!.textContent).not.toContain('Modifier');
});

test('a table: counted in the summary, its beginning in the card, read whole with its merged cells', () => {
  const td = (t: string, colspan = 1) => ({
    type: 'tableCell' as const,
    attrs: { colspan, rowspan: 1, align: null, valign: null },
    content: [{ type: 'paragraph' as const, content: [text(t)] }],
  });
  const table: RichDoc = {
    v: 1,
    title: 'Scores',
    content: [
      {
        type: 'table',
        content: [
          { type: 'tableRow', content: [td('Léa'), td('12')] },
          { type: 'tableRow', content: [td('Égalité', 2)] },
        ],
      },
    ],
  };
  const m = docMsg(1, 'lea', 60_000);
  seed('hugo', [{ ...m, data: { doc: table, pictures: {}, mentions: [], participants: [] } }]);
  const { container } = render(list());
  const card = container.querySelector('[data-msg="1"] .rt-card')!;
  expect(card.classList.contains('has-table')).toBe(true);
  expect(card.querySelector('.rt-card-meta')!.textContent).toMatch(/^Texte riche · \d+ caractères · 1 tableau$/);
  expect(card.querySelector('.rt-card-text .rt-table-frame .rt-table td')!.textContent).toBe('Léa');
  act(() => (card.querySelector('.rt-card-actions button') as HTMLButtonElement).click());
  const merged = document.querySelector('.rt-reader .rt-table tr:last-child td')!;
  expect(merged.getAttribute('colspan')).toBe('2');
});
