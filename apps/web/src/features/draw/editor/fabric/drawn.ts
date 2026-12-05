// What a text that evolves draws on a frame besides itself (openspec add-draw-motion, design.md § 5.4; the model's
// `drawnOfShown`, as the recipe draws it): a « Machine à écrire » is its WHOLE text laid out, the graphemes still to
// come painted transparent (per-character styles: no word jumps to another line), and a « Fondu » its two texts over
// each other, each its own style and opacity, in one object placed as the layer shown (each text at its place in that
// layer's plane). The renderer meets the « Fondu »'s two texts as two steps of the recipe, each a plain text.
import { Group, type TextStyle } from 'fabric';
import { graphemes, toLocal, type Drawn, type Reveal, type TextLayer } from '@slopesque/draw';
import type { Built } from './build';
import { place } from './place';
import { buildText } from './text';

/** The style of a character still to come: drawn, but not seen. */
const UNSEEN = { fill: 'transparent', stroke: 'transparent' } as const;

/** Fabric's styles hiding every grapheme of `text` from the `shown`-th on (its lines split at their breaks, a
 *  grapheme counted as Fabric counts it: Intl.Segmenter); null when every one shows. */
export function revealStyles(text: string, reveal: Reveal): TextStyle | null {
  const all = graphemes(text);
  if (reveal.graphemes >= all.length) return null;
  const styles: TextStyle = {};
  let line = 0;
  let char = 0;
  all.forEach((g, i) => {
    if (g === '\n' || g === '\r\n') {
      line++;
      char = 0;
      return;
    }
    if (i >= reveal.graphemes) (styles[line] ??= {})[char] = { ...UNSEEN };
    char++;
  });
  return styles;
}

/** A text revealing its first graphemes. */
const revealed = (l: TextLayer, r: Reveal | null): Built => buildText(l, (r && revealStyles(l.text, r)) ?? undefined);

/** The object of a text shown on a frame from what it draws there (`drawn`: the model's `drawnOfShown`). */
export function buildDrawnText(shown: TextLayer, drawn: readonly Drawn[]): Built {
  const texts = drawn.flatMap(d => (d.layer.kind === 'text' ? [{ layer: d.layer, reveal: d.reveal }] : []));
  if (texts.length === 1) return revealed(texts[0].layer, texts[0].reveal);
  const parts = texts.map(d => {
    const b = revealed(d.layer, d.reveal);
    // its place in the shown layer's plane (the same turn and scale: only where it is anchored differs)
    const at = toLocal(shown.t, { x: d.layer.t.x, y: d.layer.t.y });
    place(
      b.obj,
      { ...shown.t, x: at.x, y: at.y, rotation: 0, scaleX: 1, scaleY: 1, flipX: false, flipY: false },
      b.centre,
    );
    b.obj.set({ opacity: shown.opacity > 0 ? d.layer.opacity / shown.opacity : 0 });
    return b;
  });
  const pending = parts.flatMap(p => (p.pending ? [p.pending] : []));
  const obj = new Group(parts.map(p => p.obj));
  const c = obj.getCenterPoint();
  return { obj, centre: { x: c.x, y: c.y }, pending: pending.length ? Promise.all(pending) : undefined };
}
