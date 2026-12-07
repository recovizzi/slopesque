import type { MessageView } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import {
  cssUrl,
  editableIds,
  fmtSize,
  freshCount,
  fullQuoteParts,
  inScope,
  lineKind,
  nearBottom,
  nearTop,
  quoted,
  quoteParts,
  reactionLabel,
  reactionNames,
  removedLabel,
  unreadCount,
  unreadTitle,
} from './model';
import { member } from '../../testing/room';

const msg = (p: Partial<MessageView>): MessageView => ({
  id: 1,
  from: 'u1',
  kind: 'text',
  text: '',
  at: 0,
  reply: null,
  reactions: {},
  media: null,
  preview: null,
  data: null,
  scope: null,
  editedAt: null,
  ...p,
});

describe('scrolling', () => {
  test('at the bottom under 40 px from it; at the top under 40 px', () => {
    expect(nearBottom({ scrollHeight: 1000, scrollTop: 561, clientHeight: 400 })).toBe(true);
    expect(nearBottom({ scrollHeight: 1000, scrollTop: 560, clientHeight: 400 })).toBe(false);
    expect(nearTop({ scrollTop: 39 })).toBe(true);
    expect(nearTop({ scrollTop: 40 })).toBe(false);
  });

  test("the button counts the new lines shown: another session's game lines left out", () => {
    const list = [msg({ id: 4 }), msg({ id: 5, scope: 'cards:2' }), msg({ id: 6, scope: 'cards:3' }), msg({ id: 7 })];
    expect(freshCount(list, 4, 'cards:3')).toBe(2);
    expect(freshCount(list, 0, null)).toBe(2);
    expect(inScope(list[2]!, 'cards:3')).toBe(true);
  });

  test('its title and its count', () => {
    expect(unreadTitle(0)).toBe('Revenir en bas du chat');
    expect(unreadTitle(1)).toBe('1 nouveau message : revenir en bas');
    expect(unreadTitle(3)).toBe('3 nouveaux messages : revenir en bas');
    expect(unreadCount(12)).toBe('12');
    expect(unreadCount(100)).toBe('99+');
  });
});

describe('lines', () => {
  test('a vote, a poll, a credit only with their data; the room speaks as a system line', () => {
    expect(lineKind(msg({ kind: 'vote', data: { vote: {} } }))).toBe('vote');
    expect(lineKind(msg({ kind: 'vote' }))).toBe('message');
    expect(lineKind(msg({ kind: 'poll', data: { chatPoll: {} } }))).toBe('poll');
    expect(lineKind(msg({ kind: 'credit', data: {} }))).toBe('credit');
    expect(lineKind(msg({ kind: 'proposal', from: 'mia' }))).toBe('system'); // without its data: a line of the room
    expect(lineKind(msg({ kind: 'proposal', from: 'mia', data: { proposal: { id: 4, title: 'T' } } }))).toBe(
      'proposal',
    );
    expect(lineKind(msg({ kind: 'system' }))).toBe('system');
    expect(lineKind(msg({ kind: 'media' }))).toBe('message');
  });

  test('reactions: who, « Toi » for me; their label', () => {
    const members = new Map([['u2', member({ name: 'Hugo' })]]);
    expect(reactionNames(['u1', 'u2', 'u9'], members, 'u1')).toBe('Toi, Hugo, ?');
    expect(reactionLabel('😂', 1)).toBe('😂 : 1 réaction');
    expect(reactionLabel('😂', 2)).toBe('😂 : 2 réactions');
  });
});

describe('quotes', () => {
  const text = (t: string) => ({ kind: 'text', text: t });
  const plain = (t: string) => ({ kind: 'plain', text: t });
  test('a text as is; a picture said, with its text', () => {
    expect(quoteParts({ kind: 'text', text: 'salut' })).toEqual([text('salut')]);
    expect(quoteParts({ kind: 'media', text: '' })).toEqual([plain('📷 Image')]);
    expect(quoteParts({ kind: 'image', text: 'la vue' })).toEqual([plain('📷 '), text('la vue')]);
    expect(quoteParts({ kind: 'gif', text: '' })).toEqual([plain('GIF')]);
    expect(quoteParts({ kind: 'sticker', text: 'bravo' })).toEqual([plain('Sticker'), plain(' · '), text('bravo')]);
  });

  test('an image past its week: « Image expirée »', () => {
    expect(quoteParts({ kind: 'media', text: 'vue', expired: true })).toEqual([
      plain('📷 '),
      { kind: 'em', text: 'Image expirée' },
      plain(' · '),
      text('vue'),
    ]);
  });

  test('a picture taken off by its author: « Image retirée », « Sticker retiré », « GIF retiré »', () => {
    const em = (t: string) => [{ kind: 'em', text: t }];
    expect(quoteParts({ kind: 'image', text: '', removed: true })).toEqual(em('Image retirée'));
    expect(quoteParts({ kind: 'sticker', text: '', removed: true })).toEqual(em('Sticker retiré'));
    expect(fullQuoteParts({ kind: 'gif', text: '', removed: true })).toEqual(em('GIF retiré'));
    expect(removedLabel('image')).toBe('Image retirée');
  });

  test('a message of the list as a quote reads it: its picture’s kind, taken off or not', () => {
    const base = { id: 1, from: 'lea', at: 0, reply: null, reactions: {} };
    const none = { media: null, preview: null, data: null, scope: null, editedAt: null };
    const still = { full: null, animated: false, frames: 1, w: 1, h: 1, gif: null } as const;
    const sticker = { kind: 'sticker', src: 's', ...still, removed: false } as const;
    expect(quoted({ ...base, ...none, kind: 'media', text: 'yo', media: sticker })).toEqual({
      kind: 'sticker',
      text: 'yo',
    });
    expect(
      quoted({ ...base, ...none, kind: 'removed', text: '', media: { ...sticker, src: null, removed: true } }),
    ).toEqual({
      kind: 'sticker',
      text: '',
      removed: true,
    });
    expect(quoted({ ...base, ...none, kind: 'text', text: 'a' })).toEqual({ kind: 'text', text: 'a' });
  });

  test('the bubble: a text whole, even marked expired; a picture as in a quote', () => {
    expect(fullQuoteParts({ kind: 'text', text: 'a', expired: true })).toEqual([text('a')]);
    expect(fullQuoteParts({ kind: 'sticker', text: '' })).toEqual([plain('Sticker')]);
  });
});

describe('formats', () => {
  test('sizes in Ko and Mo', () => {
    expect(fmtSize(10)).toBe('1 Ko');
    expect(fmtSize(300 * 1024)).toBe('300 Ko');
    expect(fmtSize(2.5 * 1024 * 1024)).toBe('2,5 Mo');
  });

  test('a picture in a CSS url(): quoted, never closed early', () => {
    expect(cssUrl('https://i.test/a.jpg')).toBe('url("https://i.test/a.jpg")');
    expect(cssUrl('https://i.test/a").jpg')).toBe('url("https://i.test/a\\").jpg")');
    expect(cssUrl('a\\b\nc')).toBe('url("a\\\\b\\a c")');
  });
});

describe('editableIds (openspec: add-message-edit)', () => {
  const m = (id: number, from: string, at: number, kind: MessageView['kind'] = 'text', text = 'x') =>
    ({ id, from, kind, text, at, reply: null, reactions: {} }) as MessageView;
  const now = 10 * 60_000;
  test('my texts and pictures (with or without text), sent less than 5 minutes ago, oldest first', () => {
    const list = [
      m(1, 'lea', now - 5 * 60_000), // 5 min: no longer
      m(2, 'lea', now - 5 * 60_000 + 1000), // 4 min 59 s
      m(3, 'hugo', now - 1000),
      m(4, 'lea', now - 900, 'vote'),
      m(5, 'lea', now - 800, 'media', ''),
      m(6, 'lea', now - 700, 'media'),
      m(7, 'lea', now),
      m(8, 'lea', now, 'removed', ''), // a picture taken off: nothing left to edit
    ];
    expect(editableIds(list, 'lea', now)).toEqual([2, 5, 6, 7]);
    expect(editableIds(list, 'hugo', now)).toEqual([3]);
    expect(editableIds([], 'lea', now)).toEqual([]);
  });
  test('stops at the messages well past the window: the older ones are never read', () => {
    const old = m(1, 'lea', now - 7 * 60_000);
    const list = [old, m(2, 'lea', now - 6 * 60_000 - 1), m(3, 'lea', now - 1000)];
    expect(editableIds(list, 'lea', now)).toEqual([3]);
    // a message written at once with another, a little out of order, is still read
    expect(editableIds([m(1, 'lea', now - 1000), m(2, 'lea', now - 5 * 60_000 - 30_000)], 'lea', now)).toEqual([1]);
  });
});
