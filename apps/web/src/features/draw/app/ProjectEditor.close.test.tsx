// @vitest-environment happy-dom
// Leaving a project (openspec add-draw-app, « Enregistrement »; useSaver): when the editor closes, the home comes
// back once what changed is written and its preview made from the editor's handle — closed, unmounted at once (the
// handle already detached), or never made yet —; a failure when closing keeps the editor open, said, and closing again
// leaves, said (a failed « Réessayer » is no close; a save that succeeds in between makes the next failing close warn
// again); a failure as the editor goes said. The editor is a stand-in with the real contract (test/project-editor.tsx).
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MemoryProjects } from './storage/memory';
import { StorageError } from './storage';
import { projectEditorKit } from './test/project-editor';

const drawn = vi.hoisted(() => vi.fn());
const still = vi.hoisted(() => vi.fn(async () => new Blob(['thumb'], { type: 'image/webp' })));
vi.mock('../editor', () => import('./test/project-editor').then(m => m.standInEditor(drawn, still)));

let scope = 0;
const k = projectEditorKit();
const { s, mount, listed, title, saved, toasts, tick } = k;
beforeEach(async () => {
  vi.useFakeTimers();
  await k.setup(new MemoryProjects(`editor|${++scope}`));
  still.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

const PREVIEW = { maxSide: 256, type: 'image/webp', quality: 0.8, frame: null };

test('closing at once saves first, then makes the preview; the home comes back once both are written', async () => {
  const onClose = vi.fn();
  mount(onClose);
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Fermer'));
  expect(still).toHaveBeenCalledWith(PREVIEW); // its render started at once
  expect(onClose).not.toHaveBeenCalled();
  await tick(0);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect((await saved()).canvas.format).toBe('emoji');
  expect(await listed()).toMatchObject({ fresh: true });
  expect((await listed()).thumb?.size).toBe(5);
});

test('unmounted right after a change (the app gone): the save, and the preview from the last handle', async () => {
  mount();
  fireEvent.click(screen.getByText('change'));
  cleanup(); // React detaches the handle before the saver's clean-up
  await tick(0);
  expect(still).toHaveBeenCalledWith(PREVIEW);
  expect((await saved()).canvas.format).toBe('emoji');
  expect(await listed()).toMatchObject({ fresh: true });
});

test('a failure when closing keeps the editor, said; « Fermer » again leaves without the changes, said', async () => {
  const save = vi.spyOn(s.store, 'save').mockRejectedValue(new StorageError('quota'));
  const onClose = vi.fn();
  mount(onClose);
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Fermer'));
  await tick(0);
  const full = 'Plus de place sur cet appareil : supprime un projet.';
  expect(onClose).not.toHaveBeenCalled();
  expect(title()).toContain(full);
  expect(toasts()).toEqual([[`${full} Fermer encore quitte sans ces changements.`, 'danger']]);
  expect(await listed()).toMatchObject({ fresh: false }); // no preview of what is not saved
  fireEvent.click(screen.getByText('Fermer'));
  await tick(0);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(toasts().at(-1)).toEqual([`Les derniers changements ne sont pas enregistrés. ${full}`, 'danger']);
  save.mockRestore();
});

test('a « Réessayer » that fails does not count as a close: « Fermer » still keeps the editor once', async () => {
  vi.spyOn(s.store, 'save').mockRejectedValue(new StorageError('quota'));
  const onClose = vi.fn();
  mount(onClose);
  fireEvent.click(screen.getByText('change'));
  await tick(1000);
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
  await tick(0);
  fireEvent.click(screen.getByText('Fermer'));
  await tick(0);
  const full = 'Plus de place sur cet appareil : supprime un projet.';
  expect(onClose).not.toHaveBeenCalled();
  expect(toasts().at(-1)).toEqual([`${full} Fermer encore quitte sans ces changements.`, 'danger']);
});

test('a save that succeeds after a refused close (by itself, or Ctrl+S) gives the next failing close its warning', async () => {
  const save = vi.spyOn(s.store, 'save').mockRejectedValue(new StorageError('quota'));
  const onClose = vi.fn();
  mount(onClose);
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Fermer'));
  await tick(0);
  expect(onClose).not.toHaveBeenCalled();
  save.mockResolvedValueOnce(s.editing.meta);
  fireEvent.click(screen.getByText('change'));
  await tick(1000);
  expect(title()).toContain('Enregistré');
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Fermer'));
  await tick(0);
  expect(onClose).not.toHaveBeenCalled();
  save.mockResolvedValueOnce(s.editing.meta);
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Ctrl+S'));
  await tick(0);
  expect(title()).toContain('Enregistré');
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Fermer'));
  await tick(0);
  const full = 'Plus de place sur cet appareil : supprime un projet.';
  expect(onClose).not.toHaveBeenCalled();
  expect(toasts().at(-1)).toEqual([`${full} Fermer encore quitte sans ces changements.`, 'danger']);
});

test('a save that fails as the editor goes is said', async () => {
  vi.spyOn(s.store, 'save').mockRejectedValue(new StorageError('too-big'));
  mount();
  fireEvent.click(screen.getByText('change'));
  cleanup();
  await tick(0);
  expect(toasts()).toEqual([['Les derniers changements ne sont pas enregistrés. Ce projet dépasse 40 Mo.', 'danger']]);
});

test('a project without a fresh preview gets one when it is left, even unchanged; once', async () => {
  const save = vi.spyOn(s.store, 'save');
  s.editing = { ...s.editing, thumbless: true };
  mount();
  await tick(2000);
  expect(still).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Fermer'));
  await tick(0);
  expect(still).toHaveBeenCalledTimes(1);
  expect(save).not.toHaveBeenCalled(); // nothing changed: only the preview written
  expect(await listed()).toMatchObject({ fresh: true });
  cleanup();
  await tick(0);
  expect(still).toHaveBeenCalledTimes(1);
});
