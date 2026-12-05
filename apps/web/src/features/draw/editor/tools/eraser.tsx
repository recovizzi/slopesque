// Gomme (E; spec « Gomme en masque »): it loses nothing — each stroke goes into the mask of a layer (the model's
// addMaskStroke, in the layer's plane), « Effacer » hiding, « Restaurer » painting back what was hidden; the canvas'
// background (or its checkerboard) shows where a layer is erased. Its layer: the chosen one, else the one under the
// pointer (among several chosen, the one under the pointer), never a locked, hidden or blurring zone layer (a zone is
// resized, not erased). The trail shows while erasing; the stroke is applied at the release, and its layer chosen —
// on an animated layer, it erases the strip's selection's frames (anim/paint.ts).
// Options: Effacer / Restaurer, size, hardness (a soft edge below 100 %), « Tout restaurer » (the mask emptied).
import {
  addMaskStroke,
  clearMask,
  IDENTITY_MATRIX,
  isMasked,
  maskOutline,
  type DrawDocument,
  type Id,
  type Layer,
  type MaskStroke,
} from '@slopesque/draw';
import type { ReactNode } from 'react';
import { IconButton, Segmented } from '../../../../design';
import { eraseStroke, stampOnFrames } from '../anim/paint';
import { EraserExample } from '../help/figures';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { OptionSlider, OptionsMore, type OptionsProps } from './option-parts';
import { useToolOptions } from './options';
import { defineTool, type PointerTool, type ToolContext, type ToolDef } from './types';
import { frameDoc } from '../store/levels';

export interface EraserOptions {
  mode: MaskStroke['op'];
  size: number;
  /** 0–100 %. */
  hardness: number;
}

const erasable = (l: Layer | undefined): l is Layer => !!l && !l.hidden && !l.locked && l.kind !== 'zone';

/** The layer the eraser acts on (see the head comment); null: none. */
export function eraserTarget(doc: DrawDocument, selection: readonly Id[], hit: Id | null): Id | null {
  const chosen = doc.layers.filter(l => selection.includes(l.id));
  if (chosen.length === 1) return erasable(chosen[0]) ? chosen[0].id : null;
  const under = doc.layers.find(l => l.id === hit);
  if (chosen.length > 1) return under && chosen.includes(under) && erasable(under) ? under.id : null;
  return erasable(under) ? under.id : null;
}

function eraserSession(ctx: ToolContext<EraserOptions>): PointerTool {
  let stroke: { layer: Id; pts: number[] } | null = null;
  const look = () => {
    const o = ctx.options();
    return { op: o.mode, size: o.size, hardness: o.hardness / 100 };
  };
  const show = () => {
    if (!stroke) return;
    const { d } = maskOutline({ pts: stroke.pts, ...look() }, IDENTITY_MATRIX, false);
    ctx.preview(d ? { marks: [{ d, fill: true }] } : null);
  };
  const stop = () => {
    stroke = null;
    ctx.preview(null);
  };
  return {
    down(e) {
      const layer = eraserTarget(ctx.doc(), ctx.selection(), ctx.hit(e.p));
      stroke = layer ? { layer, pts: [e.p.x, e.p.y] } : null;
      show();
    },
    move(e) {
      if (!stroke) return;
      stroke.pts.push(e.p.x, e.p.y);
      show();
    },
    up() {
      if (!stroke) return;
      const s = stroke;
      stop();
      const o = ctx.options();
      if (o.mode === 'erase' && stampOnFrames(ctx, s.layer, eraseStroke(s.pts, o.size), 'erase')) return;
      ctx.apply(addMaskStroke(ctx.doc(), s.layer, { pts: s.pts, ...look() }), { select: [s.layer] });
    },
    cancel: stop,
  };
}

function EraserOptionsBar({ compact }: OptionsProps): ReactNode {
  const store = useEditorStore();
  const [o, set] = useToolOptions(eraserTool);
  const doc = useFrameDoc();
  const selection = useEditor(s => s.selection);
  const one = selection.length === 1 ? doc.layers.find(l => l.id === selection[0]) : undefined;
  return (
    <>
      <OptionSlider
        label="Taille"
        value={o.size}
        min={2}
        max={200}
        unit=" px"
        compact={compact}
        onChange={size => set({ size })}
      />
      <OptionsMore compact={compact}>
        {inPanel => (
          <>
            <OptionSlider
              label="Dureté"
              value={o.hardness}
              min={0}
              max={100}
              unit=" %"
              compact={inPanel}
              onChange={hardness => set({ hardness })}
            />
            <Segmented
              tone="glass"
              label="Gomme"
              value={o.mode}
              onChange={mode => set({ mode })}
              options={[
                { value: 'erase', label: 'Effacer' },
                { value: 'restore', label: 'Restaurer' },
              ]}
            />
          </>
        )}
      </OptionsMore>
      {one && isMasked(one) && !one.locked && (
        <IconButton
          size="sm"
          icon="reset"
          label="Tout restaurer"
          tip
          onClick={() => store.getState().apply(clearMask(frameDoc(store.getState()), one.id))}
        />
      )}
    </>
  );
}

export const eraserTool: ToolDef<EraserOptions> = defineTool<EraserOptions>({
  id: 'eraser',
  label: 'Gomme',
  icon: 'eraser',
  group: 'main',
  keys: [{ key: 'e', label: 'Gomme' }],
  defaults: { mode: 'erase', size: 40, hardness: 70 },
  engine: { kind: 'pointer', cursor: 'crosshair' },
  pointer: eraserSession,
  Options: EraserOptionsBar,
  help: {
    body: (
      <>
        <p>
          La gomme ne perd rien : elle cache une partie du calque choisi, sinon du calque sous le pointeur, quel que
          soit son genre (image, encre, forme, vecteur, texte). Le texte reste un texte, le vecteur garde ses points ;
          le fond de la planche (ou le damier) apparaît là où l’on gomme.
        </p>
        <p>
          « Restaurer » repeint ce qui était gommé, « Tout restaurer » rend tout le calque. La dureté adoucit le bord. «
          Pixelliser » ou « Mixer » en image rendent le gommage définitif.
        </p>
        <EraserExample />
      </>
    ),
  },
});
