// The rest of the project around the open composition, given to the engine (add-draw-motion design.md § 11): in a
// composition, the parts under and over it (levels/rest.ts) rendered off screen as two pictures of the board (the
// renderer's `bitmap`), at most 2048 px on a side, drawn by the engine at 30 % (`engine.rest`), or hidden with
// « Voir le reste ». Made again only when what they show changed (their key), never while the animation plays (the
// rest stays as it was); the latest wins when renders cross; the pictures let go when they are replaced.
import { useEffect } from 'react';
import { levelView, type DrawDocument } from '@slopesque/draw';
import type { RestPicture } from '../engine/types';
import type { RecipePart } from '../engine/render-types';
import { useEditor, useEditorStore } from '../store/context';
import { frameIndexOf, levelKey, rootDoc } from '../store/levels';
import type { EditorStoreState } from '../store/state';
import { restIndices, restParts, type RestParts } from './rest';

/** The longest side of the rest's pictures (a 30 % backdrop: sharp enough at the board's usual zooms). */
const REST_SIDE = 2048;
const REST_SCALE = 2;

/** The rest's parts in the store's state (null: the project is open, nothing around). */
function restOf(s: EditorStoreState): RestParts | null {
  if (!s.level.length) return null;
  const doc = rootDoc(s);
  if (!levelView(doc, s.level)) return null;
  const indices = restIndices(doc, s.level, frameIndexOf(s), p => s.levels.get(levelKey(p))?.frame ?? null);
  return restParts(doc, s.level, indices);
}

export function useRest() {
  const store = useEditorStore();
  const engine = useEditor(s => s.engine);
  const renderer = useEditor(s => s.renderer);

  useEffect(() => {
    if (!engine || !renderer) return;
    let key: string | null = null;
    let level = '';
    let ticket = 0;
    let shown: { under: RestPicture | null; over: RestPicture | null } = { under: null, over: null };
    let hidden = false;
    const close = (p: { under: RestPicture | null; over: RestPicture | null }) => {
      for (const r of [p.under, p.over]) if (r?.picture instanceof ImageBitmap) r.picture.close();
    };
    const picture = async (
      parts: RecipePart[],
      doc: DrawDocument,
      s: EditorStoreState,
    ): Promise<RestPicture | null> => {
      if (!parts.some(p => p.steps.length)) return null;
      const { width: w, height: h } = doc.canvas;
      const box = { x: 0, y: 0, w, h };
      const scale = Math.min(REST_SCALE, REST_SIDE / Math.max(w, h, 1));
      return { picture: await renderer.bitmap(parts, s.blobs, box, scale), box };
    };
    const update = (s: EditorStoreState) => {
      const parts = s.playing && key ? null : restOf(s);
      const hide = s.rest === 'hidden';
      if (levelKey(s.level) !== level) {
        level = levelKey(s.level);
        key = null;
        ticket++;
        close(shown);
        shown = { under: null, over: null };
        hidden = hide;
        engine.rest(s.level.length ? { ...shown, hidden } : null);
      }
      if (!s.level.length) return;
      if (!parts || parts.key === key) {
        if (hide !== hidden) engine.rest({ ...shown, hidden: (hidden = hide) });
        return;
      }
      key = parts.key;
      hidden = hide;
      const n = ++ticket;
      const doc = rootDoc(s);
      void Promise.all([picture(parts.under, doc, s), picture(parts.over, doc, s)])
        .then(([under, over]) => {
          if (n !== ticket) return close({ under, over });
          close(shown);
          shown = { under, over };
          engine.rest({ ...shown, hidden });
        })
        .catch(() => undefined); // no picture: the rest stays as it was
    };
    update(store.getState());
    const off = store.subscribe(update);
    return () => {
      off();
      ticket++;
      close(shown);
      engine.rest(null);
    };
  }, [engine, renderer, store]);
}
