// @vitest-environment happy-dom
// « Remplacer » on a media (openspec: add-richtext-app, « Médias dans le document »): its menu under the button —
// Image, GIF, Sticker —; Image opens the file chooser and the file replaces the media at its place; GIF and Sticker
// open their picker for the same media.
import type { Editor } from '@tiptap/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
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
const { PicksProvider, usePicks } = await import('./picks');
const { EditorRoomProvider } = await import('./room');
const { WritingProvider } = await import('./parts');
const { CHAT_PARTS } = await import('./profile');

const ROOM = {
  emoji: [],
  stickers: [],
  online: true,
  mentions: () => [],
  upload: () => Promise.reject(new Error('no upload')),
  fail: () => {},
};
const Wrapped = ({ children }: { children: ReactNode }) => (
  <EditorRoomProvider value={ROOM}>
    <WritingProvider value={{ dialect: 'chat', parts: CHAT_PARTS }}>
      <PicksProvider>{children}</PicksProvider>
    </WritingProvider>
  </EditorRoomProvider>
);

afterEach(() => {
  added.length = 0;
});

/** The editor's picks, read and asked from the test. */
let picks: ReturnType<typeof usePicks>;
function Probe() {
  const own = usePicks();
  useEffect(() => {
    picks = own;
  });
  return null;
}

function open() {
  render(
    <Wrapped>
      <Probe />
      <button type="button">Remplacer</button>
      <Insert editor={{} as Editor} />
    </Wrapped>,
  );
  const anchor = screen.getByText('Remplacer');
  act(() => picks.ask('replace', anchor, 12));
  return anchor;
}

test('the menu: Image, GIF, Sticker; GIF and Sticker open their picker for the same media', async () => {
  const anchor = open();
  const items = await screen.findAllByRole('menuitem');
  expect(items.map(i => i.textContent)).toEqual(['Image', 'GIF', 'Sticker']);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sticker' }));
  expect(picks.pick).toEqual({ kind: 'sticker', anchor, at: 12 });
  act(() => picks.ask('replace', anchor, 12));
  await userEvent.click(await screen.findByRole('menuitem', { name: 'GIF' }));
  expect(picks.pick).toMatchObject({ kind: 'gif', at: 12 });
});

test('Image: the file chosen replaces the media at its place', async () => {
  open();
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Image' }));
  expect(picks.pick).toBeNull();
  const f = new File([new Uint8Array(4)], 'b.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Image de remplacement'), { target: { files: [f] } });
  expect(added).toEqual([[[f], 12, true]]);
});

test('two editors keep their own picks: asking in one opens nothing in the other', async () => {
  const seen: Record<string, ReturnType<typeof usePicks>> = {};
  const Take = ({ id }: { id: string }) => {
    const own = usePicks();
    useEffect(() => {
      seen[id] = own;
    });
    return null;
  };
  render(
    <>
      <Wrapped>
        <Take id="a" />
        <button type="button">Ancre A</button>
        <Insert editor={{} as Editor} />
      </Wrapped>
      <Wrapped>
        <Take id="b" />
        <Insert editor={{} as Editor} />
      </Wrapped>
    </>,
  );
  act(() => seen.a?.ask('replace', screen.getByText('Ancre A'), 3));
  expect(await screen.findAllByRole('menuitem')).toHaveLength(3); // one menu, the first editor's
  expect(seen.a?.pick).toMatchObject({ kind: 'replace', at: 3 });
  expect(seen.b?.pick).toBeNull();
  act(() => seen.b?.end());
  expect(seen.a?.pick).not.toBeNull(); // ending the second one's picks leaves the first's
});
