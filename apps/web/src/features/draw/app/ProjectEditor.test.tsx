// @vitest-environment happy-dom
// Saving a project (openspec add-draw-app, « Enregistrement »; useSaver): 1 s after the last change, at once on
// Ctrl+S (a Toast says it, or the failure), on `pagehide`; its kept undo steps with it, given back to the editor; never
// a preview at each save; a full device said under the name with « Réessayer », the work kept and saved at the next
// try; the title renames (a failure gives the old name back); the export window downloads; « Insérer » with the room's
// pickers. Leaving the editor: ProjectEditor.close.test.tsx. The editor is a stand-in with the real contract
// (test/project-editor.tsx).
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { emptyDocument, FULL_PROFILE, projectSnapshot, type DrawDocument } from '@slopesque/draw';
import { useStore } from '../../../app/store';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ProjectEditor, type Editing } from './ProjectEditor';
import { MemoryProjects } from './storage/memory';
import { StorageError, type ProjectStore } from './storage';
import { onDevice } from './test/project-editor';

const drawn = vi.hoisted(() => vi.fn());
const still = vi.hoisted(() => vi.fn(async () => new Blob(['thumb'], { type: 'image/webp' })));
vi.mock('../editor', () => import('./test/project-editor').then(m => m.standInEditor(drawn, still)));

let memory: MemoryProjects;
let store: ProjectStore;
let editing: Editing;
let scope = 0;
beforeEach(async () => {
  vi.useFakeTimers();
  memory = new MemoryProjects(`editor|${++scope}`);
  store = onDevice(memory);
  const doc = emptyDocument({ format: 'square', background: null, animated: false }, FULL_PROFILE);
  const meta = await store.create({ name: 'Bonne nuit', doc, blobs: new Map() });
  editing = { meta, doc, past: [], blobs: new Map(), thumbless: false, back: null };
  still.mockClear();
  useStore.setState({ toasts: [] });
});
afterEach(() => {
  vi.useRealTimers();
});

const mount = (onClose = vi.fn()) => render(<ProjectEditor store={store} editing={editing} onClose={onClose} />);
const listed = async () => (await store.list())[0];
const title = () => screen.getByTestId('title').textContent;
const reopen = async () => {
  const o = await store.open(editing.meta.id);
  if (!o.ok) throw new Error('refused');
  return o;
};
const saved = async (): Promise<DrawDocument> => (await reopen()).doc;
const toasts = () => useStore.getState().toasts.map(t => [t.message, t.tone]);
const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

test('a change is saved 1 s after the last one, without rendering a preview; the title says it', async () => {
  const save = vi.spyOn(store, 'save');
  mount();
  expect(title()).toContain('Enregistré');
  fireEvent.click(screen.getByText('change'));
  expect(title()).toContain('Enregistrement…');
  await tick(600);
  fireEvent.click(screen.getByText('change'));
  await tick(600);
  expect(save).not.toHaveBeenCalled();
  await tick(400);
  expect(save).toHaveBeenCalledTimes(1);
  expect(still).not.toHaveBeenCalled(); // the preview is made when the work is left
  expect((await saved()).canvas.format).toBe('emoji');
  expect(await listed()).toMatchObject({ thumb: null, fresh: false });
  expect(title()).toContain('Enregistré');
});

test('« Insérer » in its profile, its pickers the room’s sticker and emoji (the same as a book’s page)', () => {
  mount();
  expect(screen.getByTestId('insert').textContent).toBe('sticker, emoji');
});

test('the saving state renders the title only, not the editor', async () => {
  mount();
  const first = drawn.mock.calls.length;
  fireEvent.click(screen.getByText('change'));
  expect(title()).toContain('Enregistrement…');
  await tick(1000);
  expect(title()).toContain('Enregistré');
  expect(drawn).toHaveBeenCalledTimes(first);
});

test('Ctrl+S saves at once and says it in a Toast; `pagehide` saves too', async () => {
  const save = vi.spyOn(store, 'save');
  mount();
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Ctrl+S'));
  await tick(0);
  expect(save).toHaveBeenCalledTimes(1);
  expect(title()).toContain('Enregistré');
  expect(toasts()).toEqual([['Projet enregistré', 'ok']]);
  fireEvent.click(screen.getByText('change'));
  window.dispatchEvent(new Event('pagehide'));
  await tick(0);
  expect(save).toHaveBeenCalledTimes(2);
  await tick(2000);
  expect(save).toHaveBeenCalledTimes(2); // nothing left to save
});

test('a full device: said under the name with « Réessayer », on Ctrl+S too; the work kept, saved when retried', async () => {
  const save = vi.spyOn(store, 'save').mockRejectedValue(new StorageError('quota'));
  mount();
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Ctrl+S'));
  await tick(0);
  const full = 'Plus de place sur cet appareil : supprime un projet.';
  expect(title()).toContain(full);
  expect(toasts()).toEqual([[full, 'danger']]);
  save.mockRestore();
  const retry = vi.spyOn(store, 'save');
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
  await tick(0);
  expect(retry).toHaveBeenCalledTimes(1);
  expect((await saved()).canvas.format).toBe('emoji');
  expect(title()).toContain('Enregistré');
  expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
});

test('the undo steps are saved with the project and given back to the editor when it opens again', async () => {
  mount();
  expect(screen.getByTestId('past').textContent).toBe('0');
  fireEvent.click(screen.getByText('change'));
  await tick(1000);
  const o = await reopen();
  expect(o.past).toEqual([projectSnapshot(editing.doc)]);
  cleanup();
  editing = { ...editing, doc: o.doc, past: o.past };
  mount();
  expect(screen.getByTestId('past').textContent).toBe('1');
});

test('the title renames the project in place (Escape gives the old name back)', async () => {
  const rename = vi.spyOn(store, 'rename');
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Bonne nuit' }));
  const field = screen.getByRole('textbox', { name: 'Nom du projet' });
  fireEvent.change(field, { target: { value: 'Bonne nuit Inès' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(rename).toHaveBeenCalledWith(editing.meta.id, 'Bonne nuit Inès');
  fireEvent.click(screen.getByRole('button', { name: 'Bonne nuit Inès' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Autre' } });
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
  expect(screen.getByRole('button', { name: 'Bonne nuit Inès' })).toBeTruthy();
  expect(rename).toHaveBeenCalledTimes(1);
});

test('a rename that fails gives the old name back, said', async () => {
  vi.spyOn(store, 'rename').mockRejectedValue(new StorageError('gone'));
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Bonne nuit' }));
  const field = screen.getByRole('textbox', { name: 'Nom du projet' });
  fireEvent.change(field, { target: { value: 'Autre' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  await tick(0);
  expect(screen.getByRole('button', { name: 'Bonne nuit' })).toBeTruthy();
  expect(toasts()).toEqual([['Ce projet n’est plus sur cet appareil.', 'danger']]);
});

test('working in memory only is said in the editor, and on Ctrl+S', async () => {
  store = memory;
  mount();
  const said = 'Pas de stockage sur cet appareil : télécharge ton dessin pour le garder.';
  expect(title()).toContain(said);
  fireEvent.click(screen.getByText('Ctrl+S'));
  await tick(0);
  expect(toasts()).toEqual([[said, 'neutral']]);
});

test('« Exporter » opens the export window; « Télécharger » saves the work at its size, named after the project', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Exporter' }));
  const win = screen.getByRole('dialog', { name: 'Exporter et envoyer' });
  await tick(0);
  fireEvent.click(
    within(within(win).getByRole('region', { name: 'Télécharger' })).getByRole('button', { name: 'Télécharger' }),
  );
  expect(still).toHaveBeenCalledWith({ maxSide: null, type: 'image/png', quality: 0.92, frame: null });
  expect(click).toHaveBeenCalledTimes(1);
  expect(document.querySelector<HTMLAnchorElement>('.dw-download')?.download).toBe('Bonne nuit.png');
  click.mockRestore();
});
