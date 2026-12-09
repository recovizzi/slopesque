// A result made asynchronously — a picture rendered, paper.js loaded, a bake drawn — is committed only while the view
// it was made from is still the store's (`from`: the frame view, or with `on: 'level'` the level's); else it was made
// from another document and is dropped. It goes through the store's `apply` with the blobs it brings (in the same
// `set`) and weighed against the profile's weight limit first (« Ce projet dépasse 40 Mo. »: its notice).
import type { DrawDocument } from '@slopesque/draw';
import { frameDoc, levelDoc } from './levels';
import type { ApplyOptions, EditorStore } from './state';

export type AsyncOptions = Omit<ApplyOptions, 'on' | 'budget'> & { on?: 'frame' | 'level' };

/** `next`, made from the view `from`, applied as one step; false: the view changed meanwhile, nothing changed,
 *  or refused (its notice). */
export function commitAsync(store: EditorStore, from: DrawDocument, next: DrawDocument, o: AsyncOptions = {}): boolean {
  const s = store.getState();
  if ((o.on === 'level' ? levelDoc(s) : frameDoc(s)) !== from || next === from) return false;
  return s.apply(next, { ...o, budget: true });
}
