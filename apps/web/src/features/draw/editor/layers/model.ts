// The layers panel's words and icons (spec « Calques »), pure: each kind's icon, a row's detail (« Forme »,
// « 4 traits », « 24 images », « gommé »), the count (« 7/10 »).
import { LAYER_NAMES, type DrawDocument, type Layer, type LayerKind } from '@slopesque/draw';
import type { IconName } from '../../../../design';

export const KIND_ICONS: Readonly<Record<LayerKind, IconName>> = {
  vector: 'penTool',
  shape: 'shapes',
  text: 'textTool',
  ink: 'inkLayer',
  image: 'image',
  frames: 'film',
  zone: 'blurArea',
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Under a layer's name: what it is (its kind, its strokes, its frames), and « gommé » when it has a mask. */
export function layerDetail(l: Layer, doc: DrawDocument): string {
  const what =
    l.kind === 'ink'
      ? plural(l.strokes.length, 'trait', 'traits')
      : l.kind === 'frames'
        ? plural(doc.timeline?.frames.length ?? 1, 'image', 'images')
        : LAYER_NAMES[l.kind];
  return l.mask.length ? `${what} · gommé` : what;
}

/** « 7/10 », and whether the limit is reached. */
export const layerCount = (doc: DrawDocument, limit: number) => ({
  text: `${doc.layers.length}/${limit}`,
  full: doc.layers.length >= limit,
});

/** A click on a row: this layer alone; with Maj, added to (or taken from) the chosen ones. */
export function chooseLayer(selection: readonly string[], id: string, add: boolean): string[] {
  if (!add) return [id];
  return selection.includes(id) ? selection.filter(x => x !== id) : [...selection, id];
}
