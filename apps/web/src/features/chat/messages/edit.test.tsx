// @vitest-environment happy-dom
// The pencil and the marker of an edited message (openspec: add-message-edit): « Modifier » in the bar of my messages I
// may still edit (a text, a picture with or without text), never on another's nor on a picture taken off; it goes when
// the 5 minutes are past, by the one timer of the list; an edited message ends with « (modifié à HH:MM) », its full
// date in the library's tooltip; a picture taken off with no text left is the grey line « Image retirée ».
import { EDIT_WINDOW, type MessageView, type RoomState } from '@slopesque/shared';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { clockTime, fullDateTime } from '../../../lib/moments';
import { ListAlone } from './list.testing';
import { account, member, roomState } from '../../../testing/room';

const NOW = new Date(2026, 10, 28, 14, 35).getTime();
const msg = (id: number, from: string, text: string, ago: number, more: Partial<MessageView> = {}) =>
  ({ id, from, kind: 'text', text, at: NOW - ago, reply: null, reactions: {}, ...more }) as MessageView;

function seed(messages: MessageView[]) {
  const room: Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat'> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [member({ id: 'lea', name: 'Léa', hue: 200 }), member({ id: 'hugo', name: 'Hugo', hue: 30 })],
    emoji: [],
    scope: '',
    chat: { messages, more: false, start: 'begin', after: null },
  };
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }), room: roomState(room), clockSkew: 0 });
}
const pencilOf = (c: HTMLElement, id: number) =>
  c.querySelector(`[data-msg="${id}"] .react-bar [aria-label="Modifier"]`);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
  useStore.setState({ room: null, account: null, clockSkew: 0 });
});

test('the pencil, right of « Répondre », on my messages I may still edit only', () => {
  seed([
    msg(3, 'lea', 'trop vieux', EDIT_WINDOW + 1000),
    msg(1, 'lea', 'on jou ?', 60_000),
    msg(2, 'hugo', 'salut', 50_000),
    msg(4, 'lea', '', 30_000, {
      kind: 'media',
      media: {
        kind: 'sticker',
        src: null,
        full: null,
        animated: false,
        frameCount: 1,
        w: 0,
        h: 0,
        gif: null,
        removed: false,
      },
    }),
    msg(5, 'lea', 'avec une image', 20_000, {
      kind: 'media',
      media: {
        kind: 'sticker',
        src: null,
        full: null,
        animated: false,
        frameCount: 1,
        w: 0,
        h: 0,
        gif: null,
        removed: false,
      },
    }),
    msg(6, 'lea', '', 10_000, {
      kind: 'removed',
      media: {
        kind: 'image',
        src: null,
        full: null,
        animated: false,
        frameCount: 1,
        w: 0,
        h: 0,
        gif: null,
        removed: true,
      },
    }),
  ]);
  const { container } = render(<ListAlone custom={[]} />);
  const bar = container.querySelector('[data-msg="1"] .react-bar')!;
  expect([...bar.children].slice(-2).map(b => b.getAttribute('aria-label'))).toEqual(['Répondre', 'Modifier']);
  expect(pencilOf(container, 1)!.getAttribute('title')).toBe('Modifier');
  expect(pencilOf(container, 2)).toBeNull(); // Hugo's
  expect(pencilOf(container, 3)).toBeNull(); // 5 min 1 s old
  expect(pencilOf(container, 4)).not.toBeNull(); // a sticker without text: a text to add, or the sticker to take off
  expect(pencilOf(container, 5)).not.toBeNull(); // a picture's text
  expect(pencilOf(container, 6)).toBeNull(); // a picture taken off: nothing left to edit
});

test('the pencil goes when the 5 minutes are past, live; a click asks to edit that message', () => {
  seed([msg(1, 'lea', 'bientôt', EDIT_WINDOW - 2000), msg(2, 'lea', 'plus tard', EDIT_WINDOW - 60_000)]);
  const seen = vi.fn();
  const { container } = render(<ListAlone seen={seen} />);
  act(() => pencilOf(container, 1)!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ edit: expect.objectContaining({ id: 1 }) }));
  act(() => vi.advanceTimersByTime(1000));
  expect(pencilOf(container, 1)).not.toBeNull(); // 4 min 59 s
  act(() => vi.advanceTimersByTime(1000));
  expect(pencilOf(container, 1)).toBeNull(); // 5 min
  expect(pencilOf(container, 2)).not.toBeNull();
  act(() => vi.advanceTimersByTime(60_000));
  expect(pencilOf(container, 2)).toBeNull();
});

test('« Répondre » asks the chat’s field to answer that message', () => {
  seed([msg(1, 'hugo', 'on joue ?', 1000)]);
  const seen = vi.fn();
  const { container } = render(<ListAlone seen={seen} />);
  const reply = container.querySelector('[data-msg="1"] .react-bar [aria-label="Répondre"]')!;
  act(() => reply.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ replyTo: expect.objectContaining({ id: 1 }) }));
});

test('my clock behind the server’s: the skew counts', () => {
  seed([msg(1, 'lea', 'bientôt', EDIT_WINDOW - 30_000)]);
  useStore.setState({ clockSkew: 31_000 }); // the server is 31 s ahead: the message is 5 min 1 s old
  const { container } = render(<ListAlone custom={[]} />);
  expect(pencilOf(container, 1)).toBeNull();
});

test('an edited message ends with « (modifié à HH:MM) », small and grey, its full date in the tooltip', () => {
  const at = NOW - 60_000;
  seed([msg(1, 'hugo', 'on joue ?', 120_000, { editedAt: at }), msg(2, 'hugo', 'jamais modifié', 0)]);
  const { container } = render(<ListAlone custom={[]} />);
  const edited = container.querySelector('[data-msg="1"] .msg-body .msg-edited')!;
  // the time's full date is in a hidden span after it (read by screen readers)
  expect(edited.textContent).toBe(`(modifié à ${clockTime(at)}${fullDateTime(at)})`);
  const time = edited.querySelector('time')!;
  expect(time.textContent).toBe(clockTime(at));
  expect(time.getAttribute('datetime')).toBe(new Date(at).toISOString());
  expect(time.getAttribute('data-tip')).toBe(fullDateTime(at));
  expect(container.querySelector('[data-msg="1"] .msg-body')!.textContent).toMatch(/on joue \? \(modifié à/);
  expect(container.querySelector('[data-msg="2"] .msg-edited')).toBeNull();
});

test('a picture taken off with no text left: « Image retirée », grey, its mark after it; a picture alone edited, its mark', () => {
  const at = NOW - 60_000;
  const gone = (kind: 'image' | 'sticker' | 'gif') => ({
    kind,
    src: null,
    full: null,
    animated: false,
    frameCount: 1,
    w: 0,
    h: 0,
    gif: null,
    removed: true,
  });
  seed([
    msg(1, 'hugo', '', 120_000, { kind: 'removed', media: gone('image'), editedAt: at }),
    msg(2, 'hugo', '', 110_000, { kind: 'removed', media: gone('sticker'), editedAt: at }),
    msg(3, 'hugo', '', 100_000, { kind: 'removed', media: gone('gif'), editedAt: at }),
    msg(4, 'hugo', '', 90_000, {
      kind: 'media',
      media: {
        kind: 'image',
        src: 'x.webp',
        full: null,
        animated: false,
        frameCount: 1,
        w: 4,
        h: 3,
        gif: null,
        removed: false,
      },
      editedAt: at,
    }),
  ]);
  const { container } = render(<ListAlone custom={[]} />);
  const line = (id: number) => container.querySelector(`[data-msg="${id}"] .msg-removed`);
  expect(line(1)!.textContent).toBe(`Image retirée (modifié à ${clockTime(at)}${fullDateTime(at)})`);
  expect(line(2)!.querySelector('i')!.textContent).toBe('Sticker retiré');
  expect(line(3)!.querySelector('i')!.textContent).toBe('GIF retiré');
  expect(container.querySelector('[data-msg="1"]')!.classList.contains('has-media')).toBe(false);
  expect(container.querySelector('[data-msg="1"] img')).toBeNull();
  // its text emptied, the picture stays: the mark under it
  expect(container.querySelector('[data-msg="4"] .msg-caption .msg-edited')).not.toBeNull();
});
