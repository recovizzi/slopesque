// @vitest-environment happy-dom
// An image pasted in the chat's field (openspec: update-image-formats, chat-activity « Coller une image dans le
// champ »): the same as a dropped file (the upload panel, its refusals named by format); a text pasted stays a text;
// while editing a message, refused by the note of a dropped one.
import type { MessageView } from '@slopesque/shared';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { chatField, valueOf } from './field.testing';
import { account, member, roomState } from '../../../testing/room';
import { resetNet } from '../../../testing/net';

vi.mock('../../../app/net', () => import('../../../testing/net').then(m => m.fakeNet));
vi.mock('../../../lib/emoji', async orig => ({
  ...(await orig<typeof import('../../../lib/emoji')>()),
  loadCodes: () => Promise.resolve(),
}));

const { useStore } = await import('../../../app/store');
const { Chat } = await import('../Chat');

const msg = (id: number, from: string, text: string) =>
  ({ id, from, kind: 'text', text, at: Date.now() - 10_000, reply: null, reactions: {} }) as MessageView;

beforeEach(() => {
  resetNet();
  const room = roomState({
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [member({ id: 'lea', name: 'Léa', hue: 200 }), member({ id: 'hugo', name: 'Hugo', hue: 30 })],
    emoji: [],
    stickers: [],
    scope: '',
    chat: {
      messages: [msg(1, 'lea', 'on jou ?'), msg(2, 'hugo', 'salut @Léa')],
      hasMore: false,
      start: 'begin',
      since: null,
    },
  });
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: room,
    conn: 'ok',
    note: '',
    clockSkew: 0,
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  useStore.setState({ room: null, account: null, note: '' });
});

const field = chatField;
const panel = () => document.querySelector('.chat-panel.upload');
const paste = (files: File[], text = '') =>
  act(() => {
    fireEvent.paste(field(), { clipboardData: { files, getData: (t: string) => (t === 'text/plain' ? text : '') } });
  });
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(24).fill(0)];
const shot = () => new File([new Uint8Array(PNG)], 'image.png', { type: 'image/png' });

test('an image pasted: the upload panel, as for a dropped file', async () => {
  render(<Chat />);
  paste([shot()]);
  await vi.waitFor(() => expect(panel()?.textContent).toContain('image.png'));
  expect(valueOf(field())).toBe('');
});

test('an SVG pasted: refused, its format named', async () => {
  render(<Chat />);
  paste([new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'logo.svg', { type: 'image/svg+xml' })]);
  await vi.waitFor(() =>
    expect(panel()?.textContent).toContain(
      'Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF, AVIF ou HEIC.',
    ),
  );
});

test('a text pasted (even with a picture, as cells of a spreadsheet): no panel, the text is the browser’s', () => {
  render(<Chat />);
  paste([shot()], 'A1\tB1');
  paste([], 'bonjour');
  expect(panel()).toBeNull();
});

test('an image pasted while editing: refused by the note, the edit goes on', async () => {
  render(<Chat />);
  act(() => fireEvent.click(document.querySelector('[data-msg="1"] .react-bar [aria-label="Modifier"]')!));
  paste([shot()]);
  expect(useStore.getState().note).toBe(
    "Pendant une modification, seuls les emoji s'ajoutent : envoie l'image dans un nouveau message.",
  );
  expect(valueOf(field())).toBe('on jou ?');
  await Promise.resolve();
  expect(panel()).toBeNull();
});
