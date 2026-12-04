// @vitest-environment happy-dom
// The picture of a trump's framing and of a back (openspec: add-decks-app, « Cadrer une image de carte », « Un dos de
// carte »): the same controls on both, a picture dropped on the view or pasted replaces it (a clipboard with text
// pastes the text), the way back each one names (Classique for a trump; the stored picture, or none, for a back).
import type { DeckView } from '@slopesque/shared';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const calls: [string, unknown][] = [];
vi.mock('../../app/net', () => ({
  request: (name: string, body: unknown) => {
    calls.push([name, body]);
    return Promise.resolve({ ok: true, value: name === 'decks:card' ? {} : null });
  },
  postMedia: () => Promise.resolve({ ok: false, error: 'non' }),
}));
vi.mock('./image', () => ({
  fromCard: () => Promise.resolve({ blob: new Blob(), url: 'blob:stored', w: 400, h: 560, animated: false }),
  fromFile: (f: File) => Promise.resolve({ blob: f, url: `blob:${f.name}`, w: 640, h: 480, animated: false }),
  sendCard: (shape: string) => {
    calls.push(['sendCard', shape]);
    return Promise.resolve({ ok: true, value: { id: 'm1' } });
  },
}));
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
);

const { useStore } = await import('../../app/store');
const { FrameSheet } = await import('./FrameSheet');
const { BackEditor } = await import('./BackEditor');

const pic = { src: '/media/p', still: null, media: 'p', large: '/media/p/full', animated: false, bytes: 5000 };
const set: DeckView = {
  id: 's',
  kind: 'trumps',
  name: 'Ciel',
  edge: true,
  mirror: false,
  cards: { '7': pic },
  names: null,
  createdAt: 1,
  updatedAt: 1,
};
const back: DeckView = { ...set, id: 'b', kind: 'back', name: 'Lac', cards: { '0': pic } };
const png = (name: string) => new File(['x'], name, { type: 'image/png' });
/** The picture inside the card being framed. */
const shown = () => document.querySelector('.dk-frame-svg svg image')?.getAttribute('href');
const sheet = () => document.querySelector('.dk-sheet-in')!;
const drop = (file: File) => {
  const zone = document.querySelector('[data-dropzone]')!;
  fireEvent.dragOver(zone, { dataTransfer: { types: ['Files'], files: [file] } });
  expect(zone.classList.contains('is-drop')).toBe(true);
  fireEvent.drop(zone, { dataTransfer: { types: ['Files'], files: [file] } });
};
const paste = (file: File, text = '', at: Element = sheet()) =>
  fireEvent.paste(at, { clipboardData: { files: [file], getData: () => text } });
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

beforeEach(() => {
  calls.length = 0;
  useStore.setState({ conn: 'ok', account: { id: 'me', name: 'Hugo' } as never });
});
afterEach(cleanup);

describe('a trump framed', () => {
  const open = () =>
    render(<FrameSheet set={set} n={7} narrow={false} onMove={() => {}} onClose={() => calls.push(['close', 0])} />);
  test('a picture dropped replaces it, centred, sent at « Enregistrer »', async () => {
    open();
    await waitFor(() => expect(shown()).toBe('blob:stored'));
    expect(button('Enregistrer').disabled).toBe(true);
    drop(png('neige.png'));
    await waitFor(() => expect(shown()).toBe('blob:neige.png'));
    await userEvent.click(button('Enregistrer'));
    await waitFor(() => expect(calls).toContainEqual(['decks:card', { id: 's', card: 7, mediaId: 'm1' }]));
    expect(calls).toContainEqual(['sendCard', 'trump']);
  });
  test('a picture pasted replaces it, the focus nowhere too; a clipboard with text does not', async () => {
    open();
    await waitFor(() => expect(shown()).toBe('blob:stored'));
    paste(png('tableur.png'), 'A1');
    await new Promise(r => setTimeout(r, 0));
    expect(shown()).toBe('blob:stored');
    paste(png('capture.png'));
    await waitFor(() => expect(shown()).toBe('blob:capture.png'));
    paste(png('ecran.png'), '', document.body);
    await waitFor(() => expect(shown()).toBe('blob:ecran.png'));
  });
  test('the controls: zoom, Recentrer, Changer l’image…, Remettre le Classique', async () => {
    open();
    await waitFor(() => expect(button('Recentrer').disabled).toBe(false));
    expect(screen.getByRole('slider', { name: 'Zoom' })).toBeTruthy();
    expect(button('Changer l’image…')).toBeTruthy();
    await userEvent.click(button('Remettre le Classique'));
    expect(calls).toContainEqual(['decks:card', { id: 's', card: 7, mediaId: null }]);
  });
});

describe('a back', () => {
  const open = (design: DeckView | null) =>
    render(
      <BackEditor
        design={design}
        narrow={false}
        full={false}
        name="Dos de Hugo"
        onBack={() => {}}
        onDelete={() => {}}
      />,
    );
  test('the trump’s controls; dropped, back to the stored picture, pasted, saved', async () => {
    open(back);
    await waitFor(() => expect(shown()).toBe('blob:stored'));
    expect(button('Recentrer').disabled).toBe(false);
    expect(screen.getByRole('slider', { name: 'Zoom' })).toBeTruthy();
    expect(button('Remettre l’image').disabled).toBe(true);
    drop(png('lac.png'));
    await waitFor(() => expect(shown()).toBe('blob:lac.png'));
    await userEvent.click(button('Remettre l’image'));
    expect(shown()).toBe('blob:stored');
    expect(button('Remettre l’image').disabled).toBe(true);
    paste(png('capture.png'));
    await waitFor(() => expect(shown()).toBe('blob:capture.png'));
    await userEvent.click(button('Enregistrer'));
    await waitFor(() => expect(calls).toContainEqual(['decks:card', { id: 'b', card: 0, mediaId: 'm1' }]));
    expect(calls).toContainEqual(['sendCard', 'back']);
  });
  test('a new back: a picture pasted first, « Retirer l’image » takes it away', async () => {
    open(null);
    expect(button('Créer le dos').disabled).toBe(true);
    expect(button('Retirer l’image').disabled).toBe(true);
    paste(png('montagne.png'));
    await waitFor(() => expect(button('Créer le dos').disabled).toBe(false));
    await userEvent.click(button('Retirer l’image'));
    expect(button('Créer le dos').disabled).toBe(true);
    expect(shown()).toBeUndefined();
  });
});
