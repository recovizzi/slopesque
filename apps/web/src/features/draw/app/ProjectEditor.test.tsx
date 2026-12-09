// @vitest-environment happy-dom
// Saving a project (openspec add-draw-app, « Enregistrement »; useSaver): 1 s after the last change, at once on
// Ctrl+S (a Toast says it, or the failure), on `pagehide`, when the editor closes (the home comes back once it is
// written); its kept undo steps with it, given back to the editor; its preview from the editor's handle when the work
// is left — closed, unmounted at once (the handle already detached), or never made yet —, never at each save; a full
// device said under the name with « Réessayer », the work kept and saved at the next try; a failure when closing keeps
// the editor open, said, and closing again leaves, said; a failure as the editor goes said; the title renames (a
// failure gives the old name back); the export window downloads. The editor is a stand-in with the real contract.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { emptyDocument, FULL_PROFILE, projectSnapshot, type DrawDocument } from '@slopesque/draw';
import { useStore } from '../../../app/store';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ProjectEditor, type Editing } from './ProjectEditor';
import { MemoryProjects } from './storage/memory';
import { StorageError, type ProjectStore } from './storage';

const drawn = vi.hoisted(() => vi.fn());
const still = vi.fn(async () => new Blob(['thumb'], { type: 'image/webp' }));
vi.mock('../editor', async () => {
  const { useImperativeHandle } = await import('react');
  const { emptyDocument: empty, FULL_PROFILE: full } = await import('@slopesque/draw');
  type Props = import('../editor').DrawEditorProps;
  return {
    DrawEditor(p: Props) {
      drawn();
      useImperativeHandle(p.handle, () => ({
        document: () => p.document,
        info: () => ({ vectorOnly: true, svgBlockers: [], frames: 1, frame: null, width: 1, height: 1, layers: 0 }),
        still,
        animation: () => Promise.reject(new Error('still')),
        animationWeight: () => Promise.resolve(0),
        svg: () => Promise.resolve(null),
      }));
      const next = { ...empty({ format: 'emoji', background: null, animated: false }, full) };
      return (
        <div>
          <div data-testid="title">{p.title}</div>
          <div data-testid="past">{p.past?.length ?? 0}</div>
          {p.send}
          <button onClick={() => p.onChange(next, new Map(), [...(p.past ?? []), projectSnapshot(p.document)])}>
            change
          </button>
          <button onClick={p.onSaveShortcut}>Ctrl+S</button>
          <button onClick={p.onClose}>Fermer</button>
        </div>
      );
    },
  };
});

/** The projects of `m` as if on the device (the title says « Enregistré »). */
const onDevice = (m: MemoryProjects): ProjectStore => ({
  kind: 'device',
  list: () => m.list(),
  create: p => m.create(p),
  open: id => m.open(id),
  save: (...a) => m.save(...a),
  preview: (...a) => m.preview(...a),
  rename: (id, name) => m.rename(id, name),
  duplicate: (id, name) => m.duplicate(id, name),
  remove: id => m.remove(id),
  sweep: now => m.sweep(now),
  close: () => {},
});

let scope = 0;
let memory: MemoryProjects;
let store: ProjectStore;
let editing: Editing;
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
const PREVIEW = { maxSide: 256, type: 'image/webp', quality: 0.8, frame: null };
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
  const save = vi.spyOn(store, 'save').mockRejectedValue(new StorageError('quota'));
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

test('a save that fails as the editor goes is said', async () => {
  vi.spyOn(store, 'save').mockRejectedValue(new StorageError('too-big'));
  mount();
  fireEvent.click(screen.getByText('change'));
  cleanup();
  await tick(0);
  expect(toasts()).toEqual([['Les derniers changements ne sont pas enregistrés. Ce projet dépasse 40 Mo.', 'danger']]);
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

test('a project without a fresh preview gets one when it is left, even unchanged; once', async () => {
  const save = vi.spyOn(store, 'save');
  editing = { ...editing, thumbless: true };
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
