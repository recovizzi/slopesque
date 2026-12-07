// @vitest-environment happy-dom
// Dessin's home and creation window (openspec add-draw-app, « Accueil et projets », « Nouveau projet : format,
// animation et fond », « API des applications »), over projects in memory: the cards (most recently opened first, the
// orange deletion, the Animation badge), a blank page made with its format, « Animation » and background, the 11th
// project that asks first (never silent), the cards' « ⋯ », a pasted picture, and a request from another app taken.
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { emptyDocument, type DrawDocument } from '@slopesque/draw';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeKit } from '../editor/test/fake-engine';
import { useStore } from '../../../app/store';
import { NO_APPS } from '../../apps/model';
import { useApps } from '../../apps/store';
import { DrawProjects } from './DrawProjects';
import { openInDraw } from './request';
import { DAY_MS, type ProjectStore } from './storage';
import { MemoryProjects } from './storage/memory';

// the editor runs on a fake engine (Fabric needs a real 2D context): what opens is mounted, not crashed
const fake = vi.hoisted(() => ({
  current: null as ReturnType<typeof import('../editor/test/fake-engine').fakeKit> | null,
}));
vi.mock('../editor/fabric', () => ({ createFabric: () => fake.current!.kit }));
/** The editor is on screen (its canvas engine mounted), the home gone: the tree is not merely empty. */
const editorShown = () =>
  waitFor(() => {
    expect(document.querySelector('.draw-editor')).not.toBeNull();
    expect(fake.current!.engines.at(-1)?.mounted).toBe(true);
    expect(screen.queryByText('Mes projets')).toBeNull();
  });

vi.mock('../editor/import/picture', async original => ({
  ...(await original<typeof import('../editor/import/picture')>()),
  // no canvas here: the picture kept as it is (createImageBitmap's size, below)
  compressPicture: vi.fn(async (blob: Blob) => ({
    id: 'a'.repeat(64),
    blob,
    asset: { mime: 'image/png', w: 640, h: 480, bytes: blob.size },
  })),
}));
// DOMPurify needs a real browser: the SVG parsed as it is here
vi.mock('../editor/import/svg', async original => {
  const real = await original<typeof import('../editor/import/svg')>();
  const parse = (t: string) => new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
  return { ...real, readSvg: (text: string) => real.readSvg(text, parse) };
});

const PNG = () => new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(40).fill(0)])]);
let scope = 0;
let store: ProjectStore;

/** `ages` in days since each project's last opening; the first one animated when asked. */
async function seed(ages: number[], animatedFirst = false) {
  const real = Date.now();
  for (const [i, age] of ages.entries()) {
    vi.setSystemTime(real - age * DAY_MS);
    const doc = emptyDocument({ format: 'square', background: null, animated: animatedFirst && i === 0 });
    await store.create({ name: `Projet ${i + 1}`, doc, blobs: new Map() });
  }
  vi.setSystemTime(real);
}
async function opened(id: string): Promise<DrawDocument> {
  const o = await store.open(id);
  if (!o.ok) throw new Error('refused');
  return o.doc;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.UTC(2026, 11, 4, 12));
  vi.stubGlobal('createImageBitmap', async () => ({ width: 640, height: 480, close: () => {} }));
  fake.current = fakeKit();
  store = new MemoryProjects(`test|${++scope}`);
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load(`http://s|${scope}`);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('the home: the projects most recently opened first, their lines, the orange deletion, the badge', async () => {
  await seed([25, 3, 9], true);
  render(<DrawProjects store={store} />);
  const cards = await screen.findAllByRole('listitem');
  expect(cards.map(c => within(c).getByText(/^Projet/).textContent)).toEqual(['Projet 2', 'Projet 3', 'Projet 1']);
  expect(screen.getByText('3/10')).toBeTruthy(); // in memory: no space on the device to say
  expect(screen.getByText('Pas de stockage sur cet appareil : télécharge ton dessin pour le garder.')).toBeTruthy();
  expect(within(cards[0]).getByText('ouvert il y a 3 j · 0 calque')).toBeTruthy();
  const soon = within(cards[2]).getByText('supprimé dans 5 j');
  expect(soon.className).toBe('is-soon');
  expect(within(cards[2]).getByText('Animation')).toBeTruthy(); // the animated one
  expect(within(cards[0]).queryByText('Animation')).toBeNull();
  expect(screen.getByText('Sur cet appareil seulement · 30 jours après la dernière ouverture')).toBeTruthy();
});

test('« Page vide »: Carré, Animation, the cream background → an 800 × 800 animated canvas, opened', async () => {
  const user = userEvent.setup();
  render(<DrawProjects store={store} />);
  await user.click(await screen.findByRole('button', { name: /Page vide/ }));
  const win = screen.getByRole('dialog', { name: 'Page vide' });
  expect(within(win).getByText('1024 × 768 · s’agrandit jusqu’à 2048')).toBeTruthy();
  await user.click(within(win).getByRole('button', { name: /^Carré/ }));
  await user.click(within(win).getByRole('switch', { name: 'Animation' }));
  await user.click(within(win).getByRole('button', { name: 'Crème' }));
  expect(within(win).getByText('800 × 800 · animation : 800 px au plus')).toBeTruthy();
  expect(within(win).getByRole('button', { name: /^16:9/ }).textContent).toContain('800 × 450');
  await user.click(within(win).getByRole('button', { name: 'Créer' }));
  await editorShown();
  const [p] = await store.list();
  expect(p).toMatchObject({ name: 'Sans titre', animated: true, layers: 1 });
  const doc = await opened(p.id);
  expect(doc.canvas).toEqual({ format: 'square', width: 800, height: 800, background: '#ffe9b0ff' });
  expect(doc.timeline?.frames).toHaveLength(1);
  expect(doc.layers[0]).toMatchObject({ kind: 'frames', name: 'Animation' });
});

test('« Autre… » opens the colour picker; transparent is a checkerboard', async () => {
  const user = userEvent.setup();
  render(<DrawProjects store={store} />);
  await user.click(await screen.findByRole('button', { name: /Page vide/ }));
  await user.click(screen.getByRole('button', { name: 'Autre couleur' }));
  expect(screen.getByRole('group', { name: 'Couleur du fond' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Transparent' }));
  expect(screen.queryByRole('group', { name: 'Couleur du fond' })).toBeNull();
  expect(document.querySelector('.dw-new-board.is-clear')).toBeTruthy();
});

test('the 11th project asks first, the least recently opened proposed; cancelled, nothing changes', async () => {
  const user = userEvent.setup();
  await seed([1, 2, 3, 4, 5, 6, 7, 8, 20, 9]);
  render(<DrawProjects store={store} />);
  await user.click(await screen.findByRole('button', { name: /Page vide/ }));
  const ask = screen.getByRole('alertdialog', { name: '10 projets au plus' });
  expect(
    within(ask)
      .getByRole('button', { name: /Projet 9/ })
      .getAttribute('aria-pressed'),
  ).toBe('true');
  await user.click(within(ask).getByRole('button', { name: 'Annuler' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await store.list()).toHaveLength(10);
  await user.click(screen.getByRole('button', { name: /Page vide/ }));
  const again = screen.getByRole('alertdialog', { name: '10 projets au plus' });
  await user.click(within(again).getByRole('button', { name: /Projet 3/ }));
  await user.click(within(again).getByRole('button', { name: 'Supprimer et continuer' }));
  expect(await screen.findByRole('dialog', { name: 'Page vide' })).toBeTruthy();
  expect((await store.list()).map(p => p.name)).not.toContain('Projet 3');
});

test('a list out of date (another panel filled the 10): the store’s refusal asks, the button free again', async () => {
  const user = userEvent.setup();
  await seed([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  render(<DrawProjects store={store} />);
  await user.click(await screen.findByRole('button', { name: /Page vide/ }));
  await store.create({
    name: 'Ailleurs',
    doc: emptyDocument({ format: 'square', background: null, animated: false }),
    blobs: new Map(),
  });
  const win = screen.getByRole('dialog', { name: 'Page vide' });
  await user.click(within(win).getByRole('button', { name: 'Créer' }));
  const ask = await screen.findByRole('alertdialog', { name: '10 projets au plus' });
  expect(within(win).getByRole('button', { name: 'Créer' })).toBeTruthy();
  await waitFor(() => expect(within(ask).getByRole('button', { name: /Ailleurs/ })).toBeTruthy());
  await user.click(within(ask).getByRole('button', { name: /Projet 3/ }));
  await user.click(within(ask).getByRole('button', { name: 'Supprimer et continuer' }));
  await editorShown();
  expect((await store.list()).map(p => p.name)).toContain('Sans titre');
});

test('a card’s « ⋯ »: rename, duplicate, delete (confirmed); a click opens it, its opening noted', async () => {
  const user = userEvent.setup();
  await seed([2]);
  render(<DrawProjects store={store} />);
  const more = () => screen.getAllByRole('button', { name: /^Actions : / })[0];
  await user.click(await screen.findByRole('button', { name: 'Actions : Projet 1' }));
  await user.click(screen.getByRole('menuitem', { name: 'Renommer' }));
  const name = screen.getByRole('textbox');
  await user.clear(name);
  await user.type(name, 'Bonne nuit{Enter}');
  expect(await screen.findByText('Bonne nuit')).toBeTruthy();
  await user.click(more());
  await user.click(screen.getByRole('menuitem', { name: 'Dupliquer' }));
  expect(await screen.findByText('Bonne nuit (copie)')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Actions : Bonne nuit (copie)' }));
  await user.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
  await user.click(screen.getByRole('button', { name: 'Supprimer' }));
  await waitFor(() => expect(screen.queryByText('Bonne nuit (copie)')).toBeNull());
  await user.click(screen.getByRole('button', { name: /^Bonne nuit ouvert/ }));
  await editorShown();
  expect((await store.list())[0].openedAt).toBe(Date.now());
});

test('a picture pasted on the home opens the creation window with it (« Libre » at its size)', async () => {
  render(<DrawProjects store={store} />);
  await screen.findByText('Mes projets');
  act(() => useApps.getState().launch('draw'));
  const paste = new Event('paste', { bubbles: true });
  const file = new File([PNG()], 'image.png', { type: 'image/png' });
  Object.defineProperty(paste, 'clipboardData', { value: { files: [file], getData: () => '' } });
  document.body.dispatchEvent(paste);
  const win = await screen.findByRole('dialog', { name: 'Partir d’une image' });
  expect(within(win).getByText('640 × 480 · s’agrandit jusqu’à 2048')).toBeTruthy();
});

test('a request from another app: its picture turned as viewed; « Plus tard » keeps Libre at its size', async () => {
  const user = userEvent.setup();
  const back = { label: 'Répondre à Léa avec ce dessin', icon: 'reply' as const, deliver: async () => null };
  openInDraw({ image: PNG(), rotation: 90, name: 'photo de Léa', back });
  expect(useApps.getState().active).toBe('draw');
  render(<DrawProjects store={store} />);
  const win = await screen.findByRole('dialog', { name: 'Ouvrir « photo de Léa » dans Dessin' });
  expect(within(win).getByText('480 × 640 · s’agrandit jusqu’à 2048')).toBeTruthy(); // turned
  await user.click(within(win).getByRole('button', { name: 'Plus tard' }));
  await editorShown();
  const [p] = await store.list();
  expect(p.name).toBe('photo de Léa');
  const doc = await opened(p.id);
  expect(doc.canvas).toMatchObject({ format: 'free', width: 480, height: 640, background: null });
  expect(doc.layers[0]).toMatchObject({ kind: 'image', w: 640, h: 480, t: { x: 240, y: 320, rotation: 90 } });
  expect(doc.layers[0].t.scaleX).toBeCloseTo(1);
});

test('an SVG on the home: read as vectors, « Libre » at its size, one vector layer; what was left out said', async () => {
  const user = userEvent.setup();
  const toast = vi.spyOn(useStore.getState(), 'toast');
  render(<DrawProjects store={store} />);
  await screen.findByText('Mes projets');
  act(() => useApps.getState().launch('draw'));
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><circle cx="50" cy="50" r="40"/><use href="#a"/></svg>';
  const paste = new Event('paste', { bubbles: true });
  const file = new File([svg], 'logo.svg', { type: 'image/svg+xml' });
  Object.defineProperty(paste, 'clipboardData', { value: { files: [file], getData: () => '' } });
  document.body.dispatchEvent(paste);
  const win = await screen.findByRole('dialog', { name: 'Partir d’une image : logo.svg' });
  expect(within(win).getByText('1024 × 512 · s’agrandit jusqu’à 2048')).toBeTruthy();
  expect(toast).toHaveBeenCalledWith('1 élément ignoré', 'neutral');
  await user.click(within(win).getByRole('button', { name: 'Créer' }));
  await editorShown();
  const [p] = await store.list();
  const doc = await opened(p.id);
  expect(doc.canvas).toMatchObject({ format: 'free', width: 1024, height: 512 });
  expect(doc.layers.map(l => l.kind)).toEqual(['vector']);
  expect(doc.assets).toEqual({}); // never kept as a picture
});
