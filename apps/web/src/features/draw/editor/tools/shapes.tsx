// Formes (U; R, O, L, Maj+L direct): a rectangle, an ellipse, a triangle, a polygon, a star, a heart, a speech bubble, a line or an arrow drawn by
// dragging (shape-drag.ts: Maj, Alt), one layer per shape, its inside in the primary colour and its outline in the
// secondary (the model's makeShape, Paint's rule); its ends snap to the guides and the grid (Ctrl: free). Past the
// profile's layer limit, nothing is drawn: the limit's message. Its options: the kind (the glass Segmented), the
// outline's width, the corners (rectangle, bubble), the polygon's sides, the star's branches and hollow.
import { addLayer, makeShape, type Guide, type Pt, type ShapeKind, type ShapeLayer } from '@slopesque/draw';
import type { ReactNode } from 'react';
import type { IconName } from '../../../../design';
import { OptionChoice, OptionSlider, OptionsMore, type OptionsProps } from './option-parts';
import { useToolOptions } from './options';
import { dragShape } from './shape-drag';
import { defineTool, type PointerTool, type ToolContext, type ToolDef } from './types';

export interface ShapeOptions {
  shape: ShapeKind;
  /** The outline's width (px; 0: none, for a closed shape). */
  stroke: number;
  corner: number;
  sides: number;
  branches: number;
  /** A star's inner radius, as a share of its outer one. */
  inner: number;
}

export const SHAPES: readonly { shape: ShapeKind; icon: IconName; label: string }[] = [
  { shape: 'rect', icon: 'shapeRect', label: 'Rectangle' },
  { shape: 'ellipse', icon: 'shapeEllipse', label: 'Ellipse' },
  { shape: 'triangle', icon: 'shapeTriangle', label: 'Triangle' },
  { shape: 'polygon', icon: 'shapePolygon', label: 'Polygone' },
  { shape: 'star', icon: 'shapeStar', label: 'Étoile' },
  { shape: 'heart', icon: 'shapeHeart', label: 'Cœur' },
  { shape: 'bubble', icon: 'shapeBubble', label: 'Bulle' },
  { shape: 'line', icon: 'shapeLine', label: 'Ligne' },
  { shape: 'arrow', icon: 'shapeArrow', label: 'Flèche' },
];
const shapeInfo = (s: ShapeKind) => SHAPES.find(x => x.shape === s) ?? SHAPES[0];

/** A shape layer from the press to the pointer (null: too small to draw). */
function drawn(ctx: ToolContext<ShapeOptions>, from: Pt, to: Pt, m: { shift: boolean; alt: boolean }) {
  const o = ctx.options();
  const box = dragShape(from, to, o.shape, m, o.stroke);
  if (!box) return null;
  const sides = o.shape === 'star' ? o.branches : o.sides;
  return makeShape(
    ctx.doc(),
    { shape: o.shape, w: box.w, h: box.h, strokeWidth: o.stroke, corner: o.corner, sides, inner: o.inner },
    { x: box.x, y: box.y, rotation: box.rotation },
  );
}

function shapesSession(ctx: ToolContext<ShapeOptions>): PointerTool {
  let from: Pt | null = null;
  let guides: Guide[] = [];
  const at = (e: { p: Pt; ctrl: boolean }) => {
    const p = ctx.snap(e.p, e.ctrl);
    guides = p.guides;
    return p;
  };
  const stop = () => {
    from = null;
    ctx.preview(null);
  };
  return {
    down(e) {
      const doc = ctx.doc();
      const limit = ctx.profile.limits.layers;
      if (doc.layers.length >= limit)
        return void ctx.apply(
          { ok: false, refusal: { kind: 'layers', limit, count: doc.layers.length } },
          { adding: 'shape' },
        );
      from = at(e);
    },
    move(e) {
      if (!from) return;
      const layer = drawn(ctx, from, at(e), e);
      ctx.preview({ layers: layer ? [layer] : [], guides });
    },
    up(e) {
      if (!from) return;
      const layer: ShapeLayer | null = drawn(ctx, from, at(e), e);
      stop();
      if (layer)
        ctx.apply(addLayer(ctx.doc(), layer, ctx.profile), { select: [layer.id], adding: 'shape', onScope: true });
    },
    cancel: stop,
  };
}

function ShapeOptionsBar({ compact }: OptionsProps): ReactNode {
  const [o, set] = useToolOptions(shapesTool);
  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    on: (n: number) => void,
    unit = '',
    inPanel = compact,
  ) => <OptionSlider label={label} value={value} min={min} max={max} unit={unit} compact={inPanel} onChange={on} />;
  return (
    <>
      <OptionChoice
        label="Forme"
        value={o.shape}
        choices={SHAPES.map(s => ({ value: s.shape, icon: s.icon, label: s.label }))}
        compact={compact}
        onChange={shape => set({ shape })}
      />
      {slider('Contour', o.stroke, 0, 40, stroke => set({ stroke }), ' px')}
      {(o.shape === 'rect' || o.shape === 'bubble' || o.shape === 'polygon' || o.shape === 'star') && (
        <OptionsMore compact={compact}>
          {inPanel => (
            <>
              {(o.shape === 'rect' || o.shape === 'bubble') &&
                slider('Coins', o.corner, 0, 200, corner => set({ corner }), ' px', inPanel)}
              {o.shape === 'polygon' && slider('Côtés', o.sides, 3, 12, sides => set({ sides }), '', inPanel)}
              {o.shape === 'star' && slider('Branches', o.branches, 3, 12, branches => set({ branches }), '', inPanel)}
              {o.shape === 'star' &&
                slider('Creux', Math.round(o.inner * 100), 10, 90, n => set({ inner: n / 100 }), ' %', inPanel)}
            </>
          )}
        </OptionsMore>
      )}
    </>
  );
}

export const shapesTool: ToolDef<ShapeOptions> = defineTool<ShapeOptions>({
  id: 'shapes',
  label: 'Formes',
  icon: 'shapes',
  group: 'main',
  keys: [
    { key: 'u', label: 'Formes' },
    { key: 'r', label: 'Rectangle', options: { shape: 'rect' } },
    { key: 'o', label: 'Ellipse', options: { shape: 'ellipse' } },
    { key: 'l', label: 'Ligne', options: { shape: 'line' } },
    { key: 'l', shift: true, label: 'Flèche', options: { shape: 'arrow' } },
  ],
  defaults: { shape: 'rect', stroke: 4, corner: 0, sides: 6, branches: 5, inner: 0.45 },
  engine: { kind: 'pointer', cursor: 'crosshair' },
  look: o => ({ icon: shapeInfo(o.shape).icon, label: `Formes : ${shapeInfo(o.shape).label}` }),
  pointer: shapesSession,
  Options: ShapeOptionsBar,
  help: {
    body: (
      <>
        <p>
          Glisser trace la forme choisie dans la barre d’options : rectangle, ellipse, triangle, polygone, étoile, cœur,
          bulle, ligne ou flèche. Chaque forme est un calque, l’intérieur à la couleur principale, le contour à la
          secondaire.
        </p>
        <p>
          Maj : un carré, un cercle, un cœur aux proportions gardées, un angle par pas de 15°. Alt : depuis le centre.
          Ctrl : sans aimantation.
        </p>
      </>
    ),
  },
});
