// @vitest-environment happy-dom
// Saving a project (openspec add-draw-app, « Enregistrement »; useSaver): 1 s after the last change, at once on
// « Enregistrer », on `pagehide`, when the editor closes (the home waits for it); its thumbnail from the editor's
// handle; a full device said in the title, the work kept and saved at the next try; a project just made saved once for
// its thumbnail; the title renames; the export window downloads. The editor is a stand-in with the real contract.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { emptyDocument, type DrawDocument } from '@slopesque/draw';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ProjectEditor, type Editing } from './ProjectEditor';
import { MemoryProjects } from './storage/memory';
import { StorageError, type ProjectStore } from './storage';

const still = vi.fn(async () => new Blob(['thumb'], { type: 'image/webp' }));
vi.mock('../editor', async () => {
  const { useImperativeHandle } = await import('react');
  const { emptyDocument: empty } = await import('@slopesque/draw');
  type Props = import('../editor').DrawEditorProps;
  return {
    DrawEditor(p: Props) {
      useImperativeHandle(p.handle, () => ({
        document: () => p.document,
        info: () => ({ vectorOnly: true, svgBlockers: [], frames: 1, frame: null, width: 1, height: 1, layers: 0 }),
        still,
        animation: () => Promise.reject(new Error('still')),
        animationWeight: () => Promise.resolve(0),
        svg: () => Promise.resolve(null),
      }));
      const next = { ...empty({ format: 'emoji', background: null, animated: false }) };
      return (
        <div>
          <div data-testid="title">{p.title}</div>
          {p.send}
          <button onClick={() => p.onChange(next, new Map())}>change</button>
          <button onClick={p.onSave}>Enregistrer</button>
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
  const doc = emptyDocument({ format: 'square', background: null, animated: false });
  const meta = await store.create({ name: 'Bonne nuit', doc, blobs: new Map() });
  editing = { meta, doc, blobs: new Map(), thumbless: false, back: null };
  still.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const mount = (onClose = vi.fn()) => render(<ProjectEditor store={store} editing={editing} onClose={onClose} />);
const title = () => screen.getByTestId('title').textContent;
const saved = async (): Promise<DrawDocument> => {
  const o = await store.open(editing.meta.id);
  if (!o.ok) throw new Error('refused');
  return o.doc;
};
const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

test('a change is saved 1 s after the last one, with its thumbnail; the title says it', async () => {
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
  expect(still).toHaveBeenCalledWith({ maxSide: 256, type: 'image/webp', quality: 0.8, frame: null });
  expect((await saved()).canvas.format).toBe('emoji');
  expect((await store.list())[0].thumb?.size).toBe(5);
  expect(title()).toContain('Enregistré');
});

test('« Enregistrer » saves at once; `pagehide` too', async () => {
  const save = vi.spyOn(store, 'save');
  mount();
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Enregistrer'));
  await tick(0);
  expect(save).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText('change'));
  window.dispatchEvent(new Event('pagehide'));
  await tick(0);
  expect(save).toHaveBeenCalledTimes(2);
  await tick(2000);
  expect(save).toHaveBeenCalledTimes(2); // nothing left to save
});

test('closing at once saves first: the home gets the save to wait for', async () => {
  const onClose = vi.fn<(saved: Promise<void>) => void>();
  mount(onClose);
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Fermer'));
  expect(onClose).toHaveBeenCalledTimes(1);
  await act(() => onClose.mock.calls[0][0]);
  expect((await saved()).canvas.format).toBe('emoji');
});

test('a full device: said in the title, the work kept, saved at the next try', async () => {
  const save = vi.spyOn(store, 'save').mockRejectedValueOnce(new StorageError('quota'));
  mount();
  fireEvent.click(screen.getByText('change'));
  fireEvent.click(screen.getByText('Enregistrer'));
  await tick(0);
  expect(title()).toContain('Plus de place sur cet appareil : supprime un projet.');
  fireEvent.click(screen.getByText('Enregistrer'));
  await tick(0);
  expect(save).toHaveBeenCalledTimes(2);
  expect((await saved()).canvas.format).toBe('emoji');
  expect(title()).toContain('Enregistré');
});

test('a project without its thumbnail is saved once the editor can render it', async () => {
  editing = { ...editing, thumbless: true };
  mount();
  await tick(1000);
  expect(still).toHaveBeenCalledTimes(1);
  expect((await store.list())[0].thumb?.size).toBe(5);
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

test('working in memory only is said in the editor', () => {
  store = memory;
  mount();
  expect(title()).toContain('Pas de stockage sur cet appareil : télécharge ton dessin pour le garder.');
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
