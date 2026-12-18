// @vitest-environment happy-dom
// The measure given to the model (`currentMeasure`): the same function while no font becomes ready, so the model's
// memos keep what they computed; a new one when a font becomes ready, so a text's state between two steps computed
// with the estimate (the project opened before its font came) is computed again with the font's measure.
import { frameView, type DrawDocument, type TextLayer } from '@slopesque/draw';
import { afterEach, expect, test, vi } from 'vitest';
import { frameDoc } from '../store/levels';
import { storeOf } from '../test/docs';
import { countingText, wideCanvas } from '../test/levels';
import { drawFonts } from '../../../../fonts';
import { currentMeasure } from './measure';

afterEach(() => vi.unstubAllGlobals());

/** Fonts loaded without FontFace (this test's page): ready all the same, said in the console. */
async function load(...keys: Parameters<typeof drawFonts.load>[0][]) {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  for (const k of keys) await drawFonts.load(k);
  warn.mockRestore();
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
  vi.stubGlobal('OffscreenCanvas', wideCanvas());
  const { doc, id } = countingText('playfair');
  const store = storeOf(doc);
  store.getState().set({ frame: doc.timeline!.frames[5].id });
  const estimated = xOf(frameDoc(store.getState()), id);
  await load(['playfair']);
  const fresh = countingText('playfair'); // new objects: nothing memoised
  const measured = xOf(frameView(fresh.doc, 5, { measure: currentMeasure() }), fresh.id);
  expect(measured).not.toBe(estimated);
  expect(xOf(frameDoc(store.getState()), id)).toBe(measured);
});
