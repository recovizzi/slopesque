// @vitest-environment happy-dom
// The export window of an animated work (openspec add-draw-app, « Exporter et envoyer », « Télécharger »;
// add-draw-app 4.10): its cards' weights estimated (« ≈ »), the animated WebP made at the output's size when it is
// sent; the downloads « WebP animé », « GIF » (its progress, its 1-bit transparency said), « PNG (image 3) » of the
// current frame, never an SVG (« Une animation se télécharge en WebP ou en GIF »).
import type { AccountView, RoomState } from '@slopesque/shared';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { AnimationOptions, DrawEditorHandle, DrawInfo } from '../../editor';

const calls: [string, unknown][] = [];
vi.mock('../../../../app/net', () => ({
  request: (name: string, body: unknown) => (calls.push([name, body]), Promise.resolve({ ok: true, value: null })),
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
          resolve(new Blob([new Uint8Array(9_000)], { type: o.as === 'gif' ? 'image/gif' : 'image/webp' }));
      });
    },
    animationWeight: o => Promise.resolve(o.maxSide === 800 ? 200_000 : 40_000),
    svg: () => Promise.resolve(null),
  },
};
const card = (title: string) => screen.getByRole('region', { name: title });

beforeEach(() => {
  calls.length = animations.length = stills.length = 0;
  finish = null;
  useStore.setState({ account: { id: 'lea', name: 'Léa' } as AccountView, conn: 'ok', toasts: [] });
  useStore.setState({ room: { stickers: [], emoji: [] } as Partial<RoomState> as RoomState });
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
});
afterEach(() => {
  cleanup();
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

test('the downloads of an animation: WebP animé first, GIF with its progress, the current frame’s PNG; no SVG', async () => {
  open();
  const dl = within(card('Télécharger'));
  expect(dl.getAllByRole('button').map(b => b.textContent)).toEqual([
    'Télécharger',
    'WebP animé',
    'GIF',
    'PNG (image 3)',
  ]);
  expect(dl.getByText('SVG : Une animation se télécharge en WebP ou en GIF')).toBeTruthy();
  await waitFor(() => expect(animations.some(a => a.maxSide === null && a.as === 'webp')).toBe(true));
  finish?.();
  await waitFor(() => expect(dl.getByText('9 Ko')).toBeTruthy());
  fireEvent.click(dl.getByRole('button', { name: 'GIF' }));
  await waitFor(() => expect(animations.at(-1)).toMatchObject({ as: 'gif', maxSide: null }));
  expect(dl.getByText('GIF : 256 couleurs, transparence d’un bit')).toBeTruthy();
  progress?.(0.5);
  await waitFor(() => expect(dl.getByRole('meter', { name: 'Préparation' }).getAttribute('aria-valuenow')).toBe('50'));
  finish?.();
  await waitFor(() => expect(dl.queryByRole('meter', { name: 'Préparation' })).toBeNull());
  fireEvent.click(dl.getByRole('button', { name: 'PNG (image 3)' }));
  await waitFor(() => expect(stills).toContain('image/png'));
});
