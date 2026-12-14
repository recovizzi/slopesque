// @vitest-environment happy-dom
// The export window (openspec add-draw-app, « Exporter et envoyer », « Télécharger », « Sortie mise en avant »): a card
// per output with the size measured on the render and the server's limit, the return path first and in colour, the
// room's counts and what greys an output, the emoji's name checked, each send calling its pipe (upload, chat:send-image,
// emoji:add, sticker:add), the SVG only for a vector work, a failed return path said while the others stay.
import type { EmojiView, StickerView } from '@slopesque/shared';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ReturnPath } from '../../../apps/open';
import type { DrawEditorHandle, DrawInfo } from '../../editor';
import { account, roomState } from '../../../../testing/room';

const calls: [string, unknown][] = [];
vi.mock('../../../../app/net', () => ({
  request: (name: string, body: unknown) => {
    calls.push([name, body]);
    return Promise.resolve({ ok: true, value: null });
  },
}));
vi.mock('../../../../app/upload', () => ({
  upload: (usage: string, file: File) => {
    calls.push(['upload', { usage, type: file.type, name: file.name }]);
    return Promise.resolve({ ok: true, value: { id: `m-${calls.length}` } });
  },
}));
const { useStore } = await import('../../../../app/store');
const { ExportWindow } = await import('./ExportWindow');
const { kilo } = await import('./outputs');
const { emojiNameProblem } = await import('../../../stickers/model');

const WEIGHTS = new Map<number | null, number>([
  [800, 54_000],
  [320, 8_700],
  [128, 30_000], // over the emoji's 24 Ko
  [480, 2_000],
  [null, 1_132_000],
]);
const stills: (number | null)[] = [];
const info = (over: Partial<DrawInfo> = {}): DrawInfo => ({
  vectorOnly: true,
  svgBlockers: [],
  frames: 1,
  frame: null,
  width: 1024,
  height: 1024,
  layers: 7,
  ...over,
});
const handleOf = (): { current: DrawEditorHandle } => ({
  current: {
    document: () => {
      throw new Error('unused');
    },
    info: () => info(),
    still: o => {
      stills.push(o.maxSide);
      return Promise.resolve(new Blob([new Uint8Array(WEIGHTS.get(o.maxSide) ?? 1)], { type: o.type }));
    },
    animation: () => Promise.reject(new Error('a still work')),
    animationWeight: () => Promise.reject(new Error('a still work')),
    svg: () => Promise.resolve('<svg/>'),
    selection: () => [],
    select: () => {},
    apply: () => false,
    write: () => false,
  },
});

const sticker = (i: number): StickerView => ({
  id: `s${i}`,
  src: `/media/s${i}`,
  w: 64,
  h: 64,
  bytes: 1000,
  animated: false,
  by: 'lea',
  at: i,
  updatedBy: null,
  updatedAt: null,
});
const emoji = (name: string): EmojiView => ({ ...sticker(0), id: `e-${name}`, name, url: `/media/${name}` });
function setRoom(stickers: number, names: string[] = ['gg']) {
  useStore.setState({
    room: roomState({
      stickers: Array.from({ length: stickers }, (_, i) => sticker(i)),
      emoji: names.map(emoji),
    }),
  });
}

let back: ReturnPath | null;
const deliver = vi.fn<ReturnPath['deliver']>();
const onClose = vi.fn();
function open(over: { info?: DrawInfo; name?: string } = {}) {
  render(
    <ExportWindow
      handle={handleOf()}
      name={over.name ?? 'Bonne nuit Inès'}
      info={over.info ?? info()}
      format="square"
      back={back}
      onClose={onClose}
    />,
  );
}
const card = (title: string) => screen.getByRole('region', { name: title });
const button = (title: string, name: string) => within(card(title)).getByRole('button', { name });
/** The render finished: the card's meter says its weight. */
const measured = (title: string, text: RegExp | string) =>
  waitFor(() => expect(within(card(title)).getByText(text)).toBeTruthy());
const toasts = () => useStore.getState().toasts.map(t => t.message);

beforeEach(() => {
  calls.length = 0;
  stills.length = 0;
  back = null;
  deliver.mockReset().mockResolvedValue(null);
  onClose.mockReset();
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }), conn: 'ok', toasts: [] });
  setRoom(12, ['gg']);
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
});
afterEach(() => {
  useStore.setState({ room: null, account: null, conn: 'idle' });
});

test('the cards, each with its size measured and the server’s limit; the preview, format and layers', async () => {
  open();
  expect(screen.getByText('1024 × 1024 · Carré · 7 calques')).toBeTruthy();
  await measured('Envoyer dans le chat', '54 Ko / 150 Ko');
  await measured('Ajouter aux stickers du salon', '8,7 Ko / 90 Ko');
  expect(within(card('Ajouter aux stickers du salon')).getByText('320 px · 12/60 stickers')).toBeTruthy();
  expect(within(card('Ajouter aux emoji du salon')).getByText('128 px · 1/100 emoji')).toBeTruthy();
  expect(stills).toContain(800);
  expect(stills).toContain(320);
  expect(stills).toContain(128);
  expect(screen.getAllByRole('region').map(r => r.getAttribute('aria-label'))).toEqual([
    'Envoyer dans le chat',
    'Ajouter aux stickers du salon',
    'Ajouter aux emoji du salon',
    'Télécharger',
  ]);
});

test('past the limit the server lightens it: said, not blocked', async () => {
  open();
  await measured('Ajouter aux emoji du salon', /30 Ko \/ 24 Ko · le serveur l’allégera/);
  expect(button('Ajouter aux emoji du salon', 'Ajouter').hasAttribute('disabled')).toBe(false);
});

test('the chat: the picture uploaded for the chat, then sent as a message with no reply; a Toast', async () => {
  open();
  await measured('Envoyer dans le chat', '54 Ko / 150 Ko');
  fireEvent.click(button('Envoyer dans le chat', 'Envoyer'));
  await waitFor(() => expect(toasts()).toContain('Dessin envoyé'));
  expect(calls).toEqual([
    ['upload', { usage: 'chat', type: 'image/webp', name: 'Bonne nuit Inès.webp' }],
    ['chat:send-image', { mediaId: 'm-1', text: '', replyTo: null, mentions: [] }],
  ]);
});

test('a sticker, sent to the chat too when the box is ticked', async () => {
  open();
  await measured('Ajouter aux stickers du salon', '8,7 Ko / 90 Ko');
  fireEvent.click(screen.getByLabelText('et l’envoyer dans le chat'));
  fireEvent.click(button('Ajouter aux stickers du salon', 'Ajouter'));
  await waitFor(() => expect(toasts()).toContain('Sticker ajouté et envoyé'));
  expect(calls[0]).toEqual(['upload', { usage: 'sticker', type: 'image/webp', name: 'Bonne nuit Inès.webp' }]);
  expect(calls[1]).toEqual(['sticker:add', { mediaId: 'm-1', send: true }]);
});

test('an emoji: its name proposed from the project, editable and checked, then added', async () => {
  open();
  const field = within(card('Ajouter aux emoji du salon')).getByRole('textbox');
  expect((field as HTMLInputElement).value).toBe('bonne_nuit_ines');
  await measured('Ajouter aux emoji du salon', /Ko/);
  fireEvent.change(field, { target: { value: 'GG' } });
  expect((field as HTMLInputElement).value).toBe('gg');
  expect(within(card('Ajouter aux emoji du salon')).getByText(/déjà le nom d’un emoji/)).toBeTruthy();
  expect(button('Ajouter aux emoji du salon', 'Ajouter').hasAttribute('disabled')).toBe(true);
  fireEvent.change(field, { target: { value: 'a' } });
  expect(within(card('Ajouter aux emoji du salon')).getByText(/De 2 à 24 caractères/)).toBeTruthy();
  fireEvent.change(field, { target: { value: 'nuit_douce' } });
  fireEvent.click(button('Ajouter aux emoji du salon', 'Ajouter'));
  await waitFor(() => expect(toasts()).toContain(':nuit_douce: ajouté'));
  expect(calls).toEqual([
    ['upload', { usage: 'emoji', type: 'image/webp', name: 'nuit_douce.webp' }],
    ['emoji:add', { name: 'nuit_douce', mediaId: 'm-1' }],
  ]);
});

test('the name rules: [a-z0-9_]{2,24}, free in the room', () => {
  expect(emojiNameProblem('bonne_nuit_ines', ['gg'])).toBe('');
  expect(emojiNameProblem('a', [])).toMatch(/De 2 à 24/);
  expect(emojiNameProblem('Gg', [])).toMatch(/De 2 à 24/);
  expect(emojiNameProblem('é_é', [])).toMatch(/De 2 à 24/);
  expect(emojiNameProblem('a'.repeat(25), [])).toMatch(/De 2 à 24/);
  expect(emojiNameProblem('gg', ['gg'])).toMatch(/déjà le nom/);
  expect(kilo(8700)).toBe('8,7 Ko');
  expect(kilo(150_000)).toBe('150 Ko');
  expect(kilo(6)).toBe('6 o');
});

test('a full library greys its output, with the reason; without a room nothing goes', async () => {
  setRoom(
    60,
    Array.from({ length: 100 }, (_, i) => `e${i}`),
  );
  open();
  await measured('Envoyer dans le chat', '54 Ko / 150 Ko');
  expect(button('Ajouter aux stickers du salon', 'Ajouter').hasAttribute('disabled')).toBe(true);
  expect(within(card('Ajouter aux stickers du salon')).getByText(/pleine/)).toBeTruthy();
  expect(button('Ajouter aux emoji du salon', 'Ajouter').hasAttribute('disabled')).toBe(true);
  expect(within(card('Ajouter aux emoji du salon')).getByText(/pleine/)).toBeTruthy();
  cleanup();
  useStore.setState({ room: null });
  open();
  expect(button('Envoyer dans le chat', 'Envoyer').hasAttribute('disabled')).toBe(true);
  expect(within(card('Envoyer dans le chat')).getByText(/Pas de salon/)).toBeTruthy();
  await act(async () => {}); // the renders the window started end here, not after the test
});

test('the return path: first, in colour, delivers a WebP at the chat size; the window closes', async () => {
  back = { label: 'Répondre à Léa avec ce dessin', icon: 'reply', done: 'Réponse envoyée', deliver };
  open();
  const regions = screen.getAllByRole('region');
  expect(regions[0]?.getAttribute('aria-label')).toBe('Répondre à Léa avec ce dessin');
  expect(regions[0]?.className).toContain('is-forward');
  expect(regions).toHaveLength(5);
  await measured('Répondre à Léa avec ce dessin', '54 Ko / 150 Ko');
  fireEvent.click(button('Répondre à Léa avec ce dessin', 'Envoyer'));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  const file = deliver.mock.calls[0]?.[0] as File;
  expect(file.type).toBe('image/webp');
  expect(file.size).toBe(54_000);
  expect(toasts()).toContain('Réponse envoyée');
});

test('a failed return path says why, stays, and the other outputs stay', async () => {
  back = { label: 'Remplacer l’image du document', icon: 'image', deliver };
  deliver.mockResolvedValue('Le message n’est plus là.');
  open();
  await measured('Remplacer l’image du document', '54 Ko / 150 Ko');
  fireEvent.click(button('Remplacer l’image du document', 'Envoyer'));
  await waitFor(() =>
    expect(within(card('Remplacer l’image du document')).getByText('Le message n’est plus là.')).toBeTruthy(),
  );
  expect(onClose).not.toHaveBeenCalled();
  expect(toasts()).toContain('Le message n’est plus là.');
  await measured('Envoyer dans le chat', '54 Ko / 150 Ko');
  expect(button('Envoyer dans le chat', 'Envoyer').hasAttribute('disabled')).toBe(false);
});

test('downloads: PNG at the work’s size, WebP, SVG for a vector work', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  open();
  await measured('Télécharger', '1,1 Mo');
  fireEvent.click(button('Télécharger', 'Télécharger'));
  expect(click).toHaveBeenCalledTimes(1);
  expect(document.querySelector<HTMLAnchorElement>('.dw-download')?.download).toBe('Bonne nuit Inès.png');
  fireEvent.click(within(card('Télécharger')).getByRole('button', { name: 'SVG' }));
  await measured('Télécharger', '6 o');
  fireEvent.click(button('Télécharger', 'Télécharger'));
  expect(document.querySelector<HTMLAnchorElement>('.dw-download')?.download).toBe('Bonne nuit Inès.svg');
  click.mockRestore();
});

test('a work with a picture: SVG greyed, with the reason', async () => {
  open({ info: info({ vectorOnly: false, svgBlockers: ['Une image ne passe pas en SVG'] }) });
  const svg = within(card('Télécharger')).getByRole('button', { name: 'SVG' });
  expect(svg.hasAttribute('disabled')).toBe(true);
  expect(within(card('Télécharger')).getByText('SVG : Une image ne passe pas en SVG')).toBeTruthy();
  await act(async () => {}); // the renders the window started end here, not after the test
});
