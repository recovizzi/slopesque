// @vitest-environment happy-dom
// Files pasted or dropped on the editor (openspec add-draw-app, « Importer, coller, déposer »): a picture becomes an
// image layer — kept pre-compressed, centred, as large as the canvas allows, chosen —, an SVG a vector layer (what was
// left out said), anything else refused in words; the layers' limit stops them (its notice); the profile's imports
// say what is taken. Mounted: Ctrl+V on the editor (not in a field), a file dropped on it.
import { FULL_PROFILE, projectBytes, type EditorProfile } from '@slopesque/draw';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { blank, storeOf, withRects } from '../test/docs';
import { fakeKit } from '../test/fake-engine';
import type { EditorMessage } from '../types';
import { refusalLabel } from '../overlay/refusals';
import { IMPORT_ERRORS, importFiles } from './imports';
import type { DrawRenderer } from '../engine/render-types';

const compress = vi.hoisted(() => vi.fn());
vi.mock('../../../../lib/keep-picture', async original => ({
  ...(await original<typeof import('../../../../lib/keep-picture')>()),
  // no canvas here: the picture kept as it is, 640 × 480
  compressPicture: compress.mockImplementation(async (blob: Blob) => ({
    id: 'b'.repeat(64),
    blob,
    asset: { mime: 'image/webp', w: 640, h: 480, bytes: blob.size },
  })),
}));
// DOMPurify needs a real browser: the file parsed as it is here (svg.test.ts reads the files themselves)
vi.mock('./svg', async original => {
  const real = await original<typeof import('./svg')>();
  const parse = (t: string) => new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
  return { ...real, readSvg: (text: string) => real.readSvg(text, parse) };
});
const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('../test/fake-engine').fakeKit> | null }));
vi.mock('../fabric', () => ({ createFabric: () => fake.current!.kit }));
const { DrawEditor } = await import('../DrawEditor');

const PNG = () =>
  new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(40).fill(0)])], 'photo.png', {
    type: 'image/png',
  });
const SVG = () =>
  new File(
    [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><rect width="100" height="50" fill="red"/><use href="#a"/></svg>',
    ],
    'logo.svg',
    { type: 'image/svg+xml' },
  );
const TEXT = () => new File(['bonjour'], 'notes.txt', { type: 'text/plain' });

afterEach(() => {
  compress.mockClear();
});

describe('files into the work', () => {
  test('a picture: an image layer on top, centred and as large as it fits, chosen, its bytes kept', async () => {
    const store = storeOf(withRects(1)),
      say = vi.fn();
    await importFiles(store, [PNG()], say);
    const s = store.getState(),
      doc = s.history.present.doc,
      layer = doc.layers.at(-1)!;
    expect(layer).toMatchObject({ kind: 'image', w: 640, h: 480 });
    expect(layer.t).toMatchObject({ x: 512, y: 384, rotation: 0, scaleX: 1.6, scaleY: 1.6 }); // 1024 × 768
    expect(doc.assets['b'.repeat(64)]).toMatchObject({ w: 640, h: 480 });
    expect(s.blobs.has('b'.repeat(64))).toBe(true);
    expect(s.selection).toEqual([layer.id]);
    expect(compress).toHaveBeenCalledWith(expect.any(Blob), 2048); // ≤ 2048, ≤ twice the canvas
    expect(say).not.toHaveBeenCalled();
  });

  test('an SVG: one vector layer filling the canvas, its paths at scale 1, what was left out said', async () => {
    const store = storeOf(blank()),
      say = vi.fn<(m: EditorMessage) => void>();
    await importFiles(store, [SVG()], say);
    const layer = store.getState().history.present.doc.layers.at(-1)!;
    expect(layer.kind).toBe('vector');
    expect(layer.t).toMatchObject({ x: 512, y: 384, scaleX: 1, scaleY: 1 });
    if (layer.kind !== 'vector') throw new Error('vector');
    expect(layer.items[0]!.fill).toBe('#ff0000ff');
    // 1024 × 512 read, fitted in 1024 × 768: its width
    const xs = layer.items[0]!.subpaths[0]!.nodes.map(n => n.p.x);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([-512, 512]);
    expect(say).toHaveBeenCalledWith({ text: '1 élément ignoré', error: false });
  });

  test('not an image, or an SVG where the profile takes none: said, nothing added', async () => {
    const store = storeOf(blank()),
      say = vi.fn();
    await importFiles(store, [TEXT()], say);
    expect(say).toHaveBeenLastCalledWith({ text: IMPORT_ERRORS.notImage, error: true });
    const narrow: EditorProfile = { ...FULL_PROFILE, imports: { ...FULL_PROFILE.imports, svg: false } };
    const other = storeOf(blank(), narrow);
    await importFiles(other, [SVG()], say);
    expect(say).toHaveBeenLastCalledWith({ text: IMPORT_ERRORS.noSvg, error: true });
    expect(
      store.getState().history.present.doc.layers.length + other.getState().history.present.doc.layers.length,
    ).toBe(0);
  });

  test('the layers’ limit: its notice, the files after it not read', async () => {
    const store = storeOf(withRects(10));
    await importFiles(store, [PNG(), PNG()], vi.fn());
    expect(store.getState().notice).toMatchObject({ refusal: { kind: 'layers', limit: 10, count: 10 } });
    expect(store.getState().history.present.doc.layers.length).toBe(10);
    expect(compress).toHaveBeenCalledTimes(1);
  });
});

describe('an SVG of more layers than the room (décision 40)', () => {
  // a rectangle and 12 texts: 13 layers
  const MANY = () =>
    new File(
      [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768"><rect width="100" height="50" fill="red"/>${Array.from(
          { length: 12 },
          (_, i) => `<text x="10" y="${30 + 40 * i}" font-size="20">ligne ${i}</text>`,
        ).join('')}</svg>`,
      ],
      'many.svg',
      { type: 'image/svg+xml' },
    );
  const picture = { blob: new Blob([new Uint8Array(30)], { type: 'image/webp' }), w: 1024, h: 768 };
  const unused = () => Promise.reject(new Error('unused'));
  const renderer = (layers = vi.fn(async (_layers: readonly unknown[]) => picture)): DrawRenderer => ({
    still: unused,
    pixels: unused,
    layers,
    job: unused,
    bitmap: unused,
    dispose: () => {},
  });

  test('mixed into one picture on its way in: one layer, one undo step, its note said', async () => {
    const layers = vi.fn(async (_layers: readonly unknown[]) => picture);
    const store = storeOf(withRects(3), FULL_PROFILE, renderer(layers)),
      say = vi.fn<(m: EditorMessage) => void>();
    await importFiles(store, [MANY()], say);
    const s = store.getState();
    expect(s.history.present.doc.layers.map(l => l.kind)).toEqual(['shape', 'shape', 'shape', 'image']);
    expect(layers.mock.calls[0]![0]).toHaveLength(13); // all of its layers rendered together
    expect(s.selection).toEqual([s.history.present.doc.layers.at(-1)!.id]);
    expect(say).toHaveBeenCalledWith({
      text: 'Ce SVG dépassait les 10 calques : il est mixé en un seul.',
      error: false,
    });
    expect(s.notice).toBeNull();
    store.getState().undo();
    expect(store.getState().history.present.doc.layers).toHaveLength(3);
  });

  test('a work with no room for one more layer, or no way to render: the limit’s notice, as any picture', async () => {
    const full = storeOf(withRects(10), FULL_PROFILE, renderer());
    await importFiles(full, [MANY()], vi.fn());
    expect(full.getState().notice).toMatchObject({ refusal: { kind: 'layers', limit: 10 } });
    expect(full.getState().history.present.doc.layers).toHaveLength(10);
    const blind = storeOf(withRects(3));
    await importFiles(blind, [MANY()], vi.fn());
    expect(blind.getState().notice).toMatchObject({ refusal: { kind: 'layers', limit: 10 } });
    expect(blind.getState().history.present.doc.layers).toHaveLength(3);
  });
});

describe('the project’s weight (40 MB in the app)', () => {
  const tight = (bytes: number): EditorProfile => ({
    ...FULL_PROFILE,
    limits: { ...FULL_PROFILE.limits, projectBytes: bytes },
  });
  const SAID = 'Ce projet dépasse 40 Mo.';

  test('a picture that would go past it: refused before the layer or its bytes enter, its notice said', async () => {
    const doc = blank();
    const store = storeOf(doc);
    // 41 MB: only its first bytes are read (its format), the compressed picture is as heavy
    const heavy = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), new Uint8Array(41 << 20)],
      'big.png',
      { type: 'image/png' },
    );
    await importFiles(store, [heavy], vi.fn());
    const s = store.getState();
    expect(s.history.present.doc).toBe(doc);
    expect(s.blobs.size).toBe(0);
    expect(s.notice).toMatchObject({ kind: 'limit', refusal: { kind: 'bytes' } });
    expect(refusalLabel(s.notice!.refusal)).toBe(SAID);
  });

  test('the one next to it that fits is taken; the files after a refused one are not read', async () => {
    const store = storeOf(blank(), tight(1e6));
    await importFiles(store, [PNG()], vi.fn());
    expect(store.getState().notice).toBeNull();
    expect(store.getState().history.present.doc.layers).toHaveLength(1);
    const full = storeOf(blank(), tight(10));
    await importFiles(full, [PNG(), PNG()], vi.fn());
    expect(compress).toHaveBeenCalledTimes(2); // the first, then the second of the first test’s kind
    expect(full.getState().history.present.doc.layers).toHaveLength(0);
  });

  test('an SVG’s vectors count too (their JSON), and the limit’s message is the profile’s', async () => {
    const store = storeOf(blank(), tight(projectBytes(blank()) + 50));
    await importFiles(store, [SVG()], vi.fn());
    expect(store.getState().history.present.doc.layers).toHaveLength(0);
    expect(store.getState().notice).toMatchObject({ refusal: { kind: 'bytes', limit: projectBytes(blank()) + 50 } });
  });
});

describe('mounted', () => {
  function mount(profile: EditorProfile = FULL_PROFILE) {
    fake.current = fakeKit();
    const onChange = vi.fn(),
      onMessage = vi.fn();
    const view = render(
      <DrawEditor
        profile={profile}
        document={withRects(1)}
        blobs={new Map()}
        onChange={onChange}
        onClose={() => {}}
        onMessage={onMessage}
      />,
    );
    const root = view.container.querySelector<HTMLElement>('.draw-editor')!;
    return { onChange, onMessage, root };
  }
  const clipboard = (files: File[], text = '', put = new Map<string, string>()) => ({
    files,
    getData: (t: string) => (t === 'text/plain' ? text : (put.get(t) ?? '')),
    setData: (t: string, v: string) => void put.set(t, v),
  });

  test('Ctrl+C then Ctrl+V: a copy of the chosen layer; an image copied elsewhere since: the image', async () => {
    const { root, onChange } = mount();
    fireEvent.click(root.querySelector('.draw-layer-pick')!); // the rectangle chosen
    const ours = clipboard([]);
    fireEvent.copy(root, { clipboardData: ours });
    fireEvent.paste(root, { clipboardData: ours });
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.lastCall![0].layers.map((l: { kind: string }) => l.kind)).toEqual(['shape', 'shape']);
    expect(compress).not.toHaveBeenCalled();
    fireEvent.paste(root, { clipboardData: clipboard([PNG()]) }); // the marker gone with the copy elsewhere
    await waitFor(() => expect(compress).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(onChange.mock.lastCall![0].layers.map((l: { kind: string }) => l.kind)).toEqual([
        'shape',
        'shape',
        'image',
      ]),
    );
  });

  test('Ctrl+V on the editor adds the picture; in a field, or with text too, the paste is not ours', async () => {
    const { root, onChange } = mount();
    fireEvent.paste(root, { clipboardData: clipboard([PNG()], 'A1\tB1') });
    fireEvent.paste(root, { clipboardData: clipboard([PNG()]) });
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.lastCall![0].layers.map((l: { kind: string }) => l.kind)).toEqual(['shape', 'image']);
    expect(compress).toHaveBeenCalledTimes(1);
  });

  test('a file dropped: its layer; the profile without drops leaves it to the browser', async () => {
    const { root, onChange, onMessage } = mount();
    const zone = root.querySelector('.draw-drop')!;
    const dataTransfer = { types: ['Files'], files: [TEXT(), SVG()], dropEffect: 'none' };
    await act(async () => {
      fireEvent.drop(zone, { dataTransfer });
    });
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.lastCall![0].layers.at(-1).kind).toBe('vector');
    expect(onMessage).toHaveBeenCalledWith({ text: '1 élément ignoré', error: false });
    cleanup();
    const off = mount({ ...FULL_PROFILE, imports: { ...FULL_PROFILE.imports, drop: false } });
    const event = fireEvent.drop(off.root.querySelector('.draw-drop')!, { dataTransfer });
    expect(event).toBe(true); // not prevented: not ours
  });
});
