// @vitest-environment happy-dom
// The export window of an animated work (openspec add-draw-app, « Exporter et envoyer », « Télécharger »;
// add-draw-app 4.10): its cards' weights estimated (« ≈ »), the animated WebP made at the output's size when it is
// sent; the downloads « WebP animé », « APNG », « GIF » (its progress, its 1-bit transparency said, « Tramage » on by
// default and off again), « PNG (image 3) » and « WebP (image 3) » of the current frame, never an SVG.
import { APNG_MAX_FRAMES } from '@slopesque/shared';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { AnimationOptions, DrawEditorHandle, DrawInfo } from '../../editor';
import { account, roomState } from '../../../../testing/room';

const calls: [string, unknown][] = [];
vi.mock('../../../../app/net', () => ({
  request: (name: string, body: unknown) => (calls.push([name, body]), Promise.resolve({ ok: true, value: null })),
}));
vi.mock('../../../../app/upload', () => ({
  upload: (usage: string, file: File) => {
    calls.push(['upload', { usage, type: file.type, size: file.size }]);
    return Promise.resolve({ ok: true, value: { id: 'm-1' } });
  },
}));
const { useStore } = await import('../../../../app/store');
const { ExportWindow } = await import('./ExportWindow');

const INFO: DrawInfo = {
  vectorOnly: false,
  svgBlockers: ['Une animation ne passe pas en SVG'],
  frames: 24,
  frame: 3,
  width: 480,
  height: 270,
  layers: 2,
};
const animations: AnimationOptions[] = [];
const stills: (string | null)[] = [];
let progress: ((done: number) => void) | undefined;
let finish: (() => void) | null = null;
const handle: { current: DrawEditorHandle } = {
  current: {
    document: () => {
      throw new Error('unused');
    },
    info: () => INFO,
    still: o => (stills.push(o.type), Promise.resolve(new Blob([new Uint8Array(500)], { type: o.type }))),
    animation: o => {
      animations.push(o);
      if (o.as === 'webp' && o.maxSide !== null)
        return Promise.resolve(new Blob([new Uint8Array(o.maxSide)], { type: 'image/webp' }));
      progress = o.onProgress;
      return new Promise(resolve => {
        finish = () =>
          resolve(new Blob([new Uint8Array(9_000)], { type: o.as === 'gif' ? 'image/gif' : `image/${o.as}` }));
      });
    },
    animationWeight: o => Promise.resolve(o.maxSide === 800 ? 200_000 : 40_000),
    svg: () => Promise.resolve(null),
    selection: () => [],
    select: () => {},
    apply: () => false,
    write: () => false,
  },
};
const card = (title: string) => screen.getByRole('region', { name: title });

beforeEach(() => {
  calls.length = animations.length = stills.length = 0;
  finish = null;
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }), conn: 'ok', toasts: [] });
  useStore.setState({ room: roomState({ stickers: [], emoji: [] }) });
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
});
afterEach(() => {
  useStore.setState({ room: null, account: null, conn: 'idle' });
});

const open = () =>
  render(<ExportWindow handle={handle} name="Chat" info={INFO} format="free" back={null} onClose={() => {}} />);

test('the cards estimate the animated WebP; sent, it is made at the output’s size', async () => {
  open();
  expect(screen.getByText('480 × 270 · Libre · 2 calques · 24 images')).toBeTruthy();
  await waitFor(() =>
    expect(within(card('Envoyer dans le chat')).getByText(/≈ 200 Ko \/ 150 Ko · le serveur l’allégera/)).toBeTruthy(),
  );
  expect(within(card('Ajouter aux stickers du salon')).getByText('≈ 40 Ko / 90 Ko')).toBeTruthy();
  fireEvent.click(within(card('Envoyer dans le chat')).getByRole('button', { name: 'Envoyer' }));
  await waitFor(() => expect(useStore.getState().toasts.map(t => t.message)).toContain('Dessin envoyé'));
  expect(animations.filter(a => a.maxSide === 800)).toMatchObject([{ as: 'webp' }]);
  expect(calls[0]).toEqual(['upload', { usage: 'chat', type: 'image/webp', size: 800 }]);
});

test('past the server’s APNG limit (1000 pictures), the APNG is greyed with its reason; the others stay', async () => {
  const long = { ...INFO, frames: APNG_MAX_FRAMES + 1 };
  render(<ExportWindow handle={handle} name="Chat" info={long} format="free" back={null} onClose={() => {}} />);
  const dl = within(card('Télécharger'));
  const apng = dl.getByRole('button', { name: 'APNG' });
  expect(apng.hasAttribute('disabled') || apng.getAttribute('aria-disabled') === 'true').toBe(true);
  expect(dl.getByText(`Plus de ${APNG_MAX_FRAMES} images : l’APNG n’est pas possible`)).toBeTruthy();
  fireEvent.click(apng);
  expect(animations.some(a => a.as === 'apng')).toBe(false);
  expect(dl.getByRole('button', { name: 'GIF' }).hasAttribute('disabled')).toBe(false);
  await act(async () => {}); // the renders the window started end here, not after the test
});

test('the downloads of an animation: WebP animé first, APNG, GIF dithered or not, the current frame; no SVG', async () => {
  open();
  const dl = within(card('Télécharger'));
  expect(dl.getAllByRole('button').map(b => b.textContent)).toEqual([
    'Télécharger',
    'WebP animé',
    'APNG',
    'GIF',
    'PNG (image 3)',
    'WebP (image 3)',
  ]);
  expect(dl.getByText('SVG : Une animation se télécharge en WebP animé, en APNG ou en GIF')).toBeTruthy();
  await waitFor(() => expect(animations.some(a => a.maxSide === null && a.as === 'webp')).toBe(true));
  await act(async () => finish?.());
  await waitFor(() => expect(dl.getByText('9 Ko')).toBeTruthy());
  expect(dl.queryByRole('switch', { name: 'Tramage' })).toBeNull();

  fireEvent.click(dl.getByRole('button', { name: 'APNG' }));
  await waitFor(() => expect(animations.at(-1)).toMatchObject({ as: 'apng', maxSide: null }));
  expect(dl.getByText(/^APNG : PNG animé, sans perte/)).toBeTruthy();
  await act(async () => finish?.());
  await waitFor(() => expect(dl.queryByRole('meter', { name: 'Préparation' })).toBeNull());

  fireEvent.click(dl.getByRole('button', { name: 'GIF' }));
  await waitFor(() => expect(animations.at(-1)).toMatchObject({ as: 'gif', dither: true, maxSide: null }));
  expect(dl.getByText('GIF : 256 couleurs, transparence d’un bit')).toBeTruthy();
  const tramage = dl.getByRole('switch', { name: 'Tramage' });
  expect(tramage.getAttribute('aria-checked')).toBe('true');
  act(() => progress?.(0.5));
  await waitFor(() => expect(dl.getByRole('meter', { name: 'Préparation' }).getAttribute('aria-valuenow')).toBe('50'));
  await act(async () => finish?.());
  await waitFor(() => expect(dl.queryByRole('meter', { name: 'Préparation' })).toBeNull());
  fireEvent.click(tramage);
  await waitFor(() => expect(animations.at(-1)).toMatchObject({ as: 'gif', dither: false }));
  await act(async () => finish?.());

  fireEvent.click(dl.getByRole('button', { name: 'PNG (image 3)' }));
  await waitFor(() => expect(stills).toContain('image/png'));
  fireEvent.click(dl.getByRole('button', { name: 'WebP (image 3)' }));
  await waitFor(() => expect(stills).toContain('image/webp'));
});
