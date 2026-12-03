// @vitest-environment happy-dom
// « Remplacer » on a media (openspec: add-richtext-app, « Médias dans le document »): its menu under the button —
// Image, GIF, Sticker —; Image opens the file chooser and the file replaces the media at its place; GIF and Sticker
// open their picker for the same media.
import type { Editor } from '@tiptap/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';

const added: [File[], number | null, boolean][] = [];
vi.mock('./media', () => ({
  addEmoji: () => {},
  addGif: () => {},
  addSticker: () => {},
  addImages: (_e: Editor, files: File[], at: number | null, replace: boolean) => {
    added.push([files, at, replace]);
    return Promise.resolve();
  },
}));

const { Insert } = await import('./Insert');
const { askPick, endPick, usePick } = await import('./picks');

afterEach(() => {
  cleanup();
  endPick();
  added.length = 0;
});

function open() {
  render(
    <>
      <button type="button">Remplacer</button>
      <Insert editor={{} as Editor} />
    </>,
  );
  const anchor = screen.getByText('Remplacer');
  askPick('replace', anchor, 12);
  return anchor;
}

test('the menu: Image, GIF, Sticker; GIF and Sticker open their picker for the same media', async () => {
  const anchor = open();
  const items = await screen.findAllByRole('menuitem');
  expect(items.map(i => i.textContent)).toEqual(['Image', 'GIF', 'Sticker']);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sticker' }));
  expect(usePick.getState().pick).toEqual({ kind: 'sticker', anchor, at: 12 });
  askPick('replace', anchor, 12);
  await userEvent.click(await screen.findByRole('menuitem', { name: 'GIF' }));
  expect(usePick.getState().pick).toMatchObject({ kind: 'gif', at: 12 });
});

test('Image: the file chosen replaces the media at its place', async () => {
  open();
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Image' }));
  expect(usePick.getState().pick).toBeNull();
  const f = new File([new Uint8Array(4)], 'b.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Image de remplacement'), { target: { files: [f] } });
  expect(added).toEqual([[[f], 12, true]]);
});
