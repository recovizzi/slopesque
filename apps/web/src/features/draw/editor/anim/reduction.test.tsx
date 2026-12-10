// @vitest-environment happy-dom
// An imported animation (add-draw-app 4.5): admitted as it is when it fits; past the limits the reduction window,
// asked once, with its figures (« 212 images, 640 × 360 → … »), « Réduire la taille » checked, « une image sur deux »,
// the cut said, « Image fixe (la première) »; a paste or a drop in the editor becomes an animated layer (the file kept
// as an asset), the window answered through the store (two at once: one window after the other); a still canvas too
// large takes the first picture.
import { ANIM_LIMITS, emptyDocument, FULL_PROFILE, projectBytes, type AnimInfo } from '@slopesque/draw';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { EditorContext } from '../store/context';
import { storeOf } from '../test/docs';
import { fakeDecoder } from '../test/anim';
import { importAnimation } from './import';
import { ReduceWindow } from './ReduceWindow';
import { ReductionHost } from './ReductionHost';
import { admit, reductionLine, type ReductionAnswer, type Refused } from './reduction';

const delays = (n: number, ms = 40) => Array.from({ length: n }, () => ms);
const LONG: AnimInfo = { w: 640, h: 360, delays: delays(212) };
const gif = () => new Blob([new Uint8Array([...'GIF89a'].map(c => c.charCodeAt(0))), new Uint8Array(32)]);

async function refused(info: AnimInfo): Promise<Refused> {
  let got: Refused | null = null;
  await admit(info, ANIM_LIMITS, a => ((got = a), Promise.resolve(null)), false);
  return got!;
}

describe('the admission', () => {
  test('an animation that fits is taken as it is; one past the limits asks once', async () => {
    const ask = vi.fn(() => Promise.resolve(null));
    expect(await admit({ w: 480, h: 270, delays: delays(40) }, ANIM_LIMITS, ask, false)).toMatchObject({
      w: 480,
      h: 270,
    });
    expect(ask).not.toHaveBeenCalled();
    expect(await admit(LONG, ANIM_LIMITS, ask, false)).toBeNull();
    expect(ask).toHaveBeenCalledTimes(1);
    const still = await admit(LONG, ANIM_LIMITS, () => Promise.resolve({ still: true }), false);
    expect(still).toBe('still');
  });
});

describe('the reduction window', () => {
  test('its figures, its two choices (the size reduced by default), the cut said; its three answers', async () => {
    const a = await refused(LONG);
    const answers: ReductionAnswer[] = [];
    render(<ReduceWindow admission={a} onAnswer={x => answers.push(x)} />);
    const box = (label: string) => screen.getByLabelText<HTMLInputElement>(label).checked;
    expect(box('Réduire la taille')).toBe(true);
    expect(box('Garder une image sur deux')).toBe(false);
    expect(screen.getByText(reductionLine(a.figures, a.plans[0]!.figures))).toBeTruthy();
    expect(screen.getByText(/^212 images, 640 × 360 → /)).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Garder une image sur deux'));
    fireEvent.click(screen.getByLabelText('Réduire la taille'));
    expect(screen.getByText(/^212 images, 640 × 360 → 106 images/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));
    expect(answers[0]).toMatchObject({ plan: { choice: { resize: false, alternate: true } } });
    fireEvent.click(screen.getByRole('button', { name: 'Image fixe (la première)' }));
    expect(answers[1]).toEqual({ still: true });
  });

  test('the cut, when the choices still don’t fit', async () => {
    const a = await refused({ w: 320, h: 180, delays: delays(400) });
    render(<ReduceWindow admission={a} onAnswer={() => {}} />);
    expect(screen.getByText(/^Coupée après 150 images/)).toBeTruthy();
  });
});

describe('an animation pasted in the editor', () => {
  test('becomes an animated layer: the timeline its frames, the file an asset, the layer chosen', async () => {
    const store = storeOf(emptyDocument({ format: 'sticker', background: null, animated: false }, FULL_PROFILE));
    const { decoder } = fakeDecoder({ w: 480, h: 270, count: 12, delays: delays(12, 0) });
    const file = gif();
    expect(await importAnimation(store, file, decoder)).toBe('added');
    const s = store.getState();
    const doc = s.history.present.doc;
    expect(doc.timeline?.frames.map(f => f.ms)).toEqual(delays(12, 100)); // 0 ms read as 100 ms
    const layer = doc.layers[0]!;
    expect(layer.kind).toBe('frames');
    expect(s.selection).toEqual([layer.id]);
    if (layer.kind !== 'frames') return;
    expect(layer.source?.count).toBe(12);
    expect(doc.assets[layer.source!.asset]).toMatchObject({ mime: 'image/gif', w: 480, h: 270 });
    expect(s.blobs.get(layer.source!.asset)).toBe(file);
    expect(layer.t.scaleX).toBeCloseTo(320 / 480); // contained in the sticker
  });

  test('a file that would make the project weigh more than the profile allows: refused before it enters', async () => {
    const doc = emptyDocument({ format: 'sticker', background: null, animated: false }, FULL_PROFILE);
    const profile = { ...FULL_PROFILE, limits: { ...FULL_PROFILE.limits, projectBytes: projectBytes(doc) + 10 } };
    const store = storeOf(doc, profile);
    const { decoder } = fakeDecoder({ w: 480, h: 270, count: 12, delays: delays(12, 0) });
    expect(await importAnimation(store, gif(), decoder)).toBe('full');
    const s = store.getState();
    expect(s.history.present.doc).toBe(doc);
    expect(s.blobs.size).toBe(0);
    expect(s.notice?.refusal).toMatchObject({ kind: 'bytes', limit: projectBytes(doc) + 10 });
  });

  test('past the limits: the window asks in the editor, its plan is taken', async () => {
    const store = storeOf(emptyDocument({ format: 'sticker', background: null, animated: false }, FULL_PROFILE));
    render(
      <EditorContext value={store}>
        <ReductionHost />
      </EditorContext>,
    );
    const { decoder } = fakeDecoder({ ...LONG, delays: [...LONG.delays], count: 212 });
    const done = importAnimation(store, gif(), decoder);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Importer' })).toBeTruthy());
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Importer' })));
    expect(await done).toBe('added');
    expect(store.getState().ask).toBeNull();
    const frames = store.getState().history.present.doc.timeline!.frames.length;
    expect(frames).toBeLessThanOrEqual(150);
  });

  test('two past the limits at once (two drops): one window, then the other; neither import is left waiting', async () => {
    const store = storeOf(emptyDocument({ format: 'sticker', background: null, animated: false }, FULL_PROFILE));
    render(
      <EditorContext value={store}>
        <ReductionHost />
      </EditorContext>,
    );
    const one = fakeDecoder({ ...LONG, delays: [...LONG.delays], count: 212 }).decoder;
    const two = fakeDecoder({ ...LONG, delays: [...LONG.delays], count: 212 }).decoder;
    const first = importAnimation(store, gif(), one);
    const second = importAnimation(store, gif(), two);
    const still = { name: 'Image fixe (la première)' };
    const resize = { name: 'Réduire la taille' },
      alternate = { name: 'Garder une image sur deux' };
    await waitFor(() => expect(screen.getByRole('button', still)).toBeTruthy());
    fireEvent.click(screen.getByRole('checkbox', resize));
    fireEvent.click(screen.getByRole('checkbox', alternate));
    await act(async () => fireEvent.click(screen.getByRole('button', still)));
    expect(await first).toBe('still');
    await waitFor(() => expect(screen.getByRole('button', still)).toBeTruthy());
    // the second window is a new one: its choices are the defaults, not the first one's
    expect((screen.getByRole('checkbox', resize) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole('checkbox', alternate) as HTMLInputElement).checked).toBe(false);
    await act(async () => fireEvent.click(screen.getByRole('button', still)));
    expect(await second).toBe('still');
    expect(store.getState().ask).toBeNull();
  });

  test('a still canvas larger than an animation takes the first picture, its limit said', async () => {
    const store = storeOf(emptyDocument({ format: 'square', background: null, animated: false }, FULL_PROFILE));
    const { decoder } = fakeDecoder({ w: 100, h: 100, count: 3, delays: delays(3) });
    expect(await importAnimation(store, gif(), decoder)).toBe('still');
    expect(store.getState().notice?.refusal).toMatchObject({ kind: 'side', limit: 800 });
    expect(store.getState().history.present.doc.layers).toHaveLength(0);
  });

  test('a single picture is not an animation', async () => {
    const store = storeOf(emptyDocument({ format: 'sticker', background: null, animated: false }, FULL_PROFILE));
    const { decoder } = fakeDecoder({ w: 10, h: 10, count: 1, delays: [0] });
    expect(await importAnimation(store, gif(), decoder)).toBe('still');
  });
});
