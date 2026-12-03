// The pure parts of the Texte riche documents on the server (openspec: add-richtext-app): mentions relabelled with the
// members' current names (a stranger refused), and a document's mentions moved after its text changed (an emoji
// renamed).
import { describe, expect, it } from 'vitest';
import { docText, type RichDoc } from '@slopesque/shared';
import { relabel, Stranger } from '../src/activities/richtext/relabel.js';
import { moved } from '../src/chat/chat-rewrites.service.js';

const LEA = '11111111-1111-4111-8111-111111111111',
  HUGO = '22222222-2222-4222-8222-222222222222';
const mention = (id: string, label: string) => ({ type: 'mention' as const, attrs: { id, label } });
const doc = (...inline: RichDoc['content'][number][]): RichDoc => ({ v: 1, title: '', content: inline });
const names = new Map([
  [LEA, 'Léa'],
  [HUGO, 'Hugo'],
]);

describe('relabel', () => {
  it('writes each member with his current name, each group with its word, in lists and quotes too', () => {
    const d = doc(
      { type: 'paragraph', attrs: { align: null }, content: [mention(HUGO, 'Hug'), mention('everyone', 'tous')] },
      {
        type: 'blockquote',
        content: [
          {
            type: 'bulletList',
            content: [
              {
                type: 'listItem',
                content: [{ type: 'paragraph', attrs: { align: null }, content: [mention(LEA, 'x')] }],
              },
            ],
          },
        ],
      },
    );
    expect(docText(relabel(d, names)).text).toBe('@Hugo@everyone\n@Léa');
  });
  it('in the cells of a table too', () => {
    const d = doc({
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [
            {
              type: 'tableCell',
              attrs: { colspan: 1, rowspan: 1, align: null, valign: null },
              content: [{ type: 'paragraph', content: [mention(HUGO, 'H')] }],
            },
          ],
        },
      ],
    });
    expect(docText(relabel(d, names)).text).toBe('@Hugo');
  });
  it('refuses a stranger', () => {
    const d = doc({
      type: 'paragraph',
      attrs: { align: null },
      content: [mention('33333333-3333-4333-8333-333333333333', 'Zoé')],
    });
    expect(() => relabel(d, names)).toThrow(Stranger);
  });
});

describe('moved', () => {
  it('keeps each mention, in order, at the next claim of the same member or word', () => {
    const kept = [
      { id: HUGO, at: 4, len: 5 },
      { special: 'everyone' as const, at: 20, len: 9 },
    ];
    const claims = [
      { id: LEA, at: 0 },
      { id: HUGO, at: 7 },
      { special: 'everyone' as const, at: 23 },
    ];
    expect(moved(kept, claims)).toEqual([
      { id: HUGO, at: 7, len: 5 },
      { special: 'everyone', at: 23, len: 9 },
    ]);
  });
});
