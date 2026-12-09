// Test helpers: documents to start from (the package's own helpers are not exported).
import {
  addLayer,
  emptyDocument,
  FULL_PROFILE,
  layerById,
  makeShape,
  type DrawDocument,
  type EditorProfile,
  type Layer,
} from '@slopesque/draw';
import type { DrawRenderer } from '../engine/render-types';
import { createEditorStore } from '../store/store';

export const blank = (): DrawDocument =>
  emptyDocument({ format: 'free', background: null, animated: false }, FULL_PROFILE);

/** The layer `id` of a document (present: the test put it there). */
export const layerOf = (doc: DrawDocument | null, id: string): Layer => layerById(doc!, id)!;

export function plus(doc: DrawDocument, layer: Layer): DrawDocument {
  const r = addLayer(doc, layer, FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  return r.doc;
}

/** n rectangles, 100 × 50, centred at (100·i + 100, 100). */
export function withRects(n: number): DrawDocument {
  let d = blank();
  for (let i = 0; i < n; i++)
    d = plus(d, makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100 * i + 100, y: 100 }));
  return d;
}

export const storeOf = (
  document: DrawDocument,
  profile: EditorProfile = FULL_PROFILE,
  renderer: DrawRenderer | null = null,
) => createEditorStore({ profile, document, blobs: new Map(), tool: 'select', renderer });
