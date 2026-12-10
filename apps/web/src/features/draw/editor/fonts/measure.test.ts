// @vitest-environment happy-dom
// The measure given to the model (`currentMeasure`): the same function while no font becomes ready, so the model's
// memos keep what they computed; a new one when a font becomes ready, so a text's state between two steps computed
// with the estimate (the project opened before its font came) is computed again with the font's measure.
import { FULL_PROFILE, frameView, makeText, startMotion, type DrawDocument, type TextLayer } from '@slopesque/draw';
import { afterEach, expect, test, vi } from 'vitest';
import { frameDoc } from '../store/levels';
import { animatedDoc } from '../test/anim';
import { plus, storeOf } from '../test/docs';
import { drawFonts } from './load';
import { currentMeasure } from './measure';

afterEach(() => vi.unstubAllGlobals());

/** Fonts loaded without FontFace (this test's page): ready all the same, said in the console. */
async function load(...keys: Parameters<typeof drawFonts.load>[0][]) {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  for (const k of keys) await drawFonts.load(k);
  warn.mockRestore();
}

/** A 2D context where each character is 100 px wide at the measuring size: far from the estimate. */
function wideCanvas() {
  const ctx = { font: '', measureText: (s: string) => ({ width: s.length * 100 }) };
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return ctx;
      }
    },
  );
}

/** « Score : 0 » in Playfair, left-aligned, counting to « Score : 1000 » over 20 frames (a « Compteur » keeps its
 *  anchor by its measured width); its id. */
function counting(): { doc: DrawDocument; id: string } {
  let doc = animatedDoc(20);
  const t = makeText(
    doc,
    { text: 'Score : 0', font: 'playfair', size: 40, weight: 400, italic: false, align: 'left' },
    { x: 200, y: 200 },
  );
  doc = plus(doc, t);
  const frames = doc.timeline!.frames.map(f => f.id);
  const r = startMotion(doc, t.id, frames[0], frames[19], 'linear', FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  const motion = r.doc.layers.find(l => l.id === t.id)!.motion!;
  const end = motion.keys[1];
  if (end.pose.kind !== 'text') throw new Error('a text');
  const keys = [motion.keys[0], { ...end, pose: { ...end.pose, text: 'Score : 1000' } }];
  return {
    doc: { ...r.doc, layers: r.doc.layers.map(l => (l.id === t.id ? { ...l, motion: { ...motion, keys } } : l)) },
    id: t.id,
  };
}
const xOf = (doc: DrawDocument, id: string) => (doc.layers.find(l => l.id === id) as TextLayer).t.x;

test('the same function while no font becomes ready; another once one does; a font ready again changes nothing', async () => {
  const first = currentMeasure();
  expect(currentMeasure()).toBe(first);
  await load(['mono']);
  const second = currentMeasure();
  expect(second).not.toBe(first);
  expect(currentMeasure()).toBe(second);
  await load(['mono']);
  expect(currentMeasure()).toBe(second);
});

test('a counting text seen before its font is ready is seen with its measure once the font is', async () => {
  wideCanvas();
  const { doc, id } = counting();
  const store = storeOf(doc);
  store.getState().set({ frame: doc.timeline!.frames[5].id });
  const estimated = xOf(frameDoc(store.getState()), id);
  await load(['playfair']);
  const fresh = counting(); // new objects: nothing memoised
  const measured = xOf(frameView(fresh.doc, 5, { measure: currentMeasure() }), fresh.id);
  expect(measured).not.toBe(estimated);
  expect(xOf(frameDoc(store.getState()), id)).toBe(measured);
});
