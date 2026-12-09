// Pinceau (B; spec « Pinceau et calque d'encre »): smooth strokes (perfect-freehand through the model) in the primary
// colour, its opacity the brush's, into the chosen ink layer — none chosen, or one not visible on the current frame:
// a new one just above the chosen layer, visible on the strip's scope; Maj: a new one whatever is chosen (the model's addInkStroke and its refusals: the layers, 500 strokes); on an
// animated layer, stamped on the strip's selection (anim/paint.ts). The stroke shows as it is drawn (the same outline
// as the result). Alt: the eyedropper (Maj + Alt: the secondary). « Traits » (or a double click on an ink layer with
// Sélection): a click chooses a stroke of an ink layer, dragging moves it, the primary colour recolours it, Suppr
// deletes it (ink-pick.ts). Options: size 1–120 px, smoothing, opacity.
import {
  addInkStroke,
  colourParts,
  INK_DEFAULTS,
  inkColour,
  makeInk,
  moveInkStroke,
  spanIndices,
  transformAt,
  withAlpha,
  type DrawDocument,
  type Id,
  type InkLayer,
  type Layer,
  type Pt,
} from '@slopesque/draw';
import type { ReactNode } from 'react';
import { IconButton } from '../../../../design';
import { stampOnFrames } from '../anim/paint';
import { useEditor, useEditorStore } from '../store/context';
import { colourPicker, type ColourPick } from './eyedropper';
import {
  attachInkStrokes,
  chosenStroke,
  deleteChosenStroke,
  setPicking,
  STROKE_REACH,
  strokeAt,
  strokeMarks,
} from './ink-pick';
import { OptionSlider, OptionsMore, type OptionsProps } from './option-parts';
import { useToolOptions } from './options';
import { defineTool, type PointerTool, type ToolContext, type ToolDef } from './types';
import { frameDoc } from '../store/levels';

export interface BrushOptions {
  size: number;
  /** 0–100: how much the hand's tremble is smoothed. */
  smoothing: number;
  /** 5–100 %. */
  opacity: number;
  /** « Traits »: the pointer chooses and moves strokes instead of drawing. */
  pick: boolean;
}

/** The ink layer a stroke goes to: the one chosen layer, or among several the topmost ink one (else the topmost) —
 *  never one whose span leaves out the current frame `frame` (a stroke there would not show: a new layer instead). */
export function brushTarget(doc: DrawDocument, selection: readonly Id[], frame: number | null = null): Id | null {
  const shown = (l: Layer) => {
    if (frame === null) return true;
    const s = spanIndices(doc, l);
    return s === 'all' || (s !== 'none' && s.from <= frame && frame <= s.to);
  };
  const chosen = doc.layers.filter(l => selection.includes(l.id) && shown(l));
  if (chosen.length <= 1) return chosen[0]?.id ?? null;
  return (chosen.findLast(l => l.kind === 'ink') ?? chosen[chosen.length - 1]).id;
}

/** The stroke being drawn as it will look, in a layer on the canvas' own plane (the preview). */
function drawing(doc: DrawDocument, pts: number[], o: BrushOptions): InkLayer {
  const ink = makeInk(doc, transformAt(0, 0));
  return { ...ink, strokes: [{ id: 'drawing', pts, ...strokeLook(doc, o) }] };
}

/** What a new stroke takes from the options and the primary colour. */
function strokeLook(doc: DrawDocument, o: BrushOptions) {
  const primary = inkColour(doc.palette, 'primary'); // « Aucune » is no ink: the secondary, or black
  return {
    size: o.size,
    colour: withAlpha(primary, colourParts(primary).a * (o.opacity / 100)),
    smoothing: o.smoothing / 100,
    thinning: INK_DEFAULTS.thinning,
  };
}

/** « Traits »: a press chooses the stroke under it (or none), dragging moves it — one step per drag. */
function pickSession(ctx: ToolContext<BrushOptions>): PointerTool {
  let from: Pt | null = null;
  return {
    down(e) {
      const hit = strokeAt(ctx.doc(), e.p, ctx.selection(), STROKE_REACH / ctx.view.get().zoom);
      ctx.chooseStroke(hit);
      if (hit) ctx.apply(ctx.doc(), { select: [hit.layer] });
      from = hit ? e.p : null;
    },
    move(e) {
      const c = from && chosenStroke(ctx.doc(), ctx.stroke());
      if (!from || !c) return;
      const next = moveInkStroke(ctx.doc(), c.layer.id, c.stroke.id, e.p.x - from.x, e.p.y - from.y);
      ctx.apply(next, { gesture: `stroke:${c.stroke.id}` });
      from = e.p;
    },
    up() {
      if (from) ctx.endGesture();
      from = null;
    },
    cancel: () => void (from = null),
  };
}

function brushSession(ctx: ToolContext<BrushOptions>): PointerTool {
  const pick = pickSession(ctx);
  let picking: ColourPick | null = null;
  let stroke: { pts: number[]; fresh: boolean; into: Id | null } | null = null;
  let mode: 'draw' | 'pick' | 'colour' | null = null;
  const stop = () => {
    stroke = null;
    ctx.preview(null);
  };
  if (ctx.options().pick) ctx.preview({ marks: strokeMarks(ctx.doc(), ctx.stroke()) });
  return {
    down(e) {
      if (e.alt) {
        mode = 'colour';
        picking = colourPicker(ctx, e.shift ? 'secondary' : 'primary');
        return picking.at(e.p);
      }
      if (ctx.options().pick) {
        mode = 'pick';
        return pick.down(e);
      }
      mode = 'draw';
      stroke = { pts: [e.p.x, e.p.y], fresh: e.shift, into: brushTarget(ctx.doc(), ctx.selection(), ctx.frame()) };
      ctx.preview({ layers: [drawing(ctx.doc(), stroke.pts, ctx.options())] });
    },
    move(e) {
      if (mode === 'colour') return picking?.at(e.p);
      if (mode === 'pick') return pick.move(e);
      if (!stroke) return;
      const n = stroke.pts.length;
      if (Math.hypot(e.p.x - stroke.pts[n - 2], e.p.y - stroke.pts[n - 1]) < 0.5 / ctx.view.get().zoom) return;
      stroke.pts.push(e.p.x, e.p.y);
      ctx.preview({ layers: [drawing(ctx.doc(), stroke.pts, ctx.options())] });
    },
    up(e) {
      const was = mode;
      mode = null;
      if (was === 'colour') return void (picking?.done(), (picking = null));
      if (was === 'pick') return pick.up(e);
      if (!stroke) return;
      const s = stroke;
      stop();
      const doc = ctx.doc();
      const look = { pts: s.pts, ...strokeLook(doc, ctx.options()) };
      if (!s.fresh && stampOnFrames(ctx, s.into, look, 'over')) return;
      const r = addInkStroke(doc, look, { layer: s.into, fresh: s.fresh }, ctx.profile);
      ctx.apply(r, { select: r.ok && r.layer ? [r.layer] : undefined, adding: 'ink', onScope: true });
    },
    cancel() {
      mode = null;
      picking = null;
      pick.cancel?.();
      stop();
    },
  };
}

function BrushOptionsBar({ compact }: OptionsProps): ReactNode {
  const store = useEditorStore();
  const [o, set] = useToolOptions(brushTool);
  const chosen = useEditor(s => chosenStroke(frameDoc(s), s.stroke) !== null);
  return (
    <>
      {!o.pick && (
        <OptionSlider
          label="Taille"
          value={o.size}
          min={1}
          max={120}
          unit=" px"
          compact={compact}
          onChange={size => set({ size })}
        />
      )}
      {!o.pick && (
        <OptionsMore compact={compact}>
          {inPanel => (
            <>
              {
                <OptionSlider
                  label="Lissage"
                  value={o.smoothing}
                  min={0}
                  max={100}
                  compact={inPanel}
                  onChange={smoothing => set({ smoothing })}
                />
              }
              {
                <OptionSlider
                  label="Opacité"
                  value={o.opacity}
                  min={5}
                  max={100}
                  unit=" %"
                  compact={inPanel}
                  onChange={opacity => set({ opacity })}
                />
              }
            </>
          )}
        </OptionsMore>
      )}
      <IconButton
        size="sm"
        icon="directSelect"
        label="Traits : choisir, déplacer"
        tip
        pressed={o.pick}
        onClick={() => setPicking(store, brushTool, !o.pick)}
      />
      {o.pick && chosen && (
        <IconButton
          size="sm"
          icon="trash"
          label="Supprimer le trait (Suppr)"
          tip
          onClick={() => deleteChosenStroke(store)}
        />
      )}
    </>
  );
}

export const brushTool: ToolDef<BrushOptions> = defineTool<BrushOptions>({
  id: 'brush',
  label: 'Pinceau',
  icon: 'brush',
  group: 'main',
  keys: [{ key: 'b', label: 'Pinceau' }],
  defaults: { size: 10, smoothing: 60, opacity: 100, pick: false },
  engine: { kind: 'pointer', cursor: 'crosshair' },
  pointer: brushSession,
  attach: (store, engine) => attachInkStrokes(store, engine, brushTool),
  Options: BrushOptionsBar,
  help: {
    body: (
      <>
        <p>
          Glisser trace un trait lissé, à la couleur principale, dans le calque d’encre choisi ; sans calque d’encre
          choisi, le premier trait en crée un juste au-dessus du calque choisi. Un calque d’encre compte pour un seul
          calque, jusqu’à 500 traits. Maj + trait : un nouveau calque d’encre.
        </p>
        <p>
          Chaque trait reste un objet : avec « Traits » (ou un double-clic sur le calque avec la Sélection), un clic
          choisit un trait, glisser le déplace, la couleur principale le recolore, Suppr le supprime. Alt + clic prend
          la couleur sous le pointeur (Maj + Alt : la secondaire). Le lissage arrondit la main qui tremble.
        </p>
      </>
    ),
  },
});
