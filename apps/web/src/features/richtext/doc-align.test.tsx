// @vitest-environment happy-dom
// A document's alignments as the room reads them, and the preview's links (openspec: add-richtext-app, « Mise en forme
// et raccourcis », « Tableaux », « Aperçu »): a centred paragraph and a heading on the right (their class), a cell on
// the right and a merged cell in the middle (theirs); a link of the preview opens the chat's link menu, no tab at once.
import type { RichDoc, RoomState } from '@slopesque/shared';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useStore } from '../../app/store';
import { DocReaderHost } from './reader/DocReader';
import { closeReader, openPreview } from './reader/store';
import { account, roomState } from '../../testing/room';

const text = (t: string) => ({ type: 'text' as const, text: t, marks: [] });
const line = (t: string) => ({ type: 'paragraph' as const, content: [text(t)] });
const doc: RichDoc = {
  v: 1,
  title: 'Scores',
  content: [
    { type: 'paragraph', attrs: { align: 'center' }, content: [text('Bienvenue')] },
    { type: 'heading', attrs: { level: 1, align: 'right' }, content: [text('Manche 1')] },
    {
      type: 'paragraph',
      attrs: { align: null },
      content: [
        { type: 'text', text: 'les règles', marks: [{ type: 'link', attrs: { href: 'https://example.org' } }] },
      ],
    },
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [
            {
              type: 'tableCell',
              attrs: { colspan: 1, rowspan: 2, align: null, valign: 'middle' },
              content: [line('Léa')],
            },
            {
              type: 'tableCell',
              attrs: { colspan: 1, rowspan: 1, align: 'right', valign: null },
              content: [line('12')],
            },
          ],
        },
        {
          type: 'tableRow',
          content: [
            { type: 'tableCell', attrs: { colspan: 1, rowspan: 1, align: null, valign: null }, content: [line('9')] },
          ],
        },
      ],
    },
  ],
};

afterEach(() => {
  cleanup();
  closeReader();
  vi.restoreAllMocks();
  useStore.setState({ room: null, account: null });
});

test('the preview shows the alignments, and its links go through the chat’s menu', () => {
  const room: Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat'> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [],
    emoji: [],
    scope: '',
    chat: { messages: [], hasMore: false, start: 'begin', since: null },
  };
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }), room: roomState(room) });
  const open = vi.spyOn(window, 'open').mockImplementation(() => null);
  const action = { label: 'Envoyer dans le chat', reason: null, run: () => undefined };
  act(() => openPreview({ doc, pictures: {} }, action, 'Tel que le salon le lira'));
  render(<DocReaderHost />);
  const reader = document.querySelector('.rt-reader')!;
  expect(reader.textContent).toContain('Tel que le salon le lira');
  expect(reader.querySelector('p.rt-p.align-center')!.textContent).toBe('Bienvenue');
  expect(reader.querySelector('h2.rt-h1.align-right')!.textContent).toBe('Manche 1');
  expect(reader.querySelector('td.align-right')!.textContent).toBe('12');
  const merged = reader.querySelector('td[rowspan="2"]')!;
  expect(merged.className).toBe('valign-middle');
  act(() => (reader.querySelector('a.rt-link') as HTMLAnchorElement).click());
  const menu = document.querySelector('.link-menu')!;
  expect(menu.textContent).toContain('Ouvrir dans le navigateur intégré');
  expect(menu.textContent).toContain('Ouvrir dans un nouvel onglet');
  expect(open).not.toHaveBeenCalled();
});
