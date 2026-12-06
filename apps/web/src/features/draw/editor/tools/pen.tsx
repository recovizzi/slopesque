// Plume (P): a vector drawn node by node (pen-path.ts: click, drag, close on the first node, Entrée or double-click,
// Retour arrière, Échap). While it draws, the engine's preview shows the path in its paints, the segment to the
// pointer and the nodes; its nodes snap to the guides and the grid (Ctrl: free). When it ends, a new vector layer
// (the model's centredVector): inside the primary colour when closed (« Remplir »), outline the secondary (Paint's
// rule); past the profile's layer limit, nothing is drawn: the limit's message. Its options: « Remplir », the
// outline's width.
import {
  addLayer,
  centredVector,
  newId,
  strokeOf,
  type DrawDocument,
  type Guide,
  type Path,
  type PathNode,
} from '@slopesque/draw';
import { Switch } from '../../../../design';
import { OptionSlider, OptionsMore, type OptionsProps } from './option-parts';
import { useToolOptions } from './options';
import { PEN_IDLE, penDown, penKey, penMove, penShown, penUp, type PenDone, type PenState } from './pen-path';
import { defineTool, type PointerTool, type ToolContext, type ToolDef } from './types';

export interface PenOptions {
  /** A closed path is filled with the primary colour. */
  fill: boolean;
  /** The outline's width (px; 0: none, if the path is filled). */
  stroke: number;
}

/** Screen px: how near the first node closes the path; a pull shorter than this makes a corner. */
const NEAR = 9;
const PULL = 3;

/** The path of these nodes, in the pen's paints (`closed`: filled if the option says so). */
function penPath(doc: DrawDocument, nodes: PathNode[], closed: boolean, o: PenOptions): Path {
  const fill = closed && o.fill ? doc.palette.primary : null;
  const width = o.stroke > 0 || fill ? o.stroke : 1;
  return {
    id: newId(),
    subpaths: [{ nodes, closed }],
    fill,
    stroke: width > 0 && doc.palette.secondary !== null ? strokeOf(doc.palette.secondary, width) : null,
    rule: 'nonzero',
  };
}

function penSession(ctx: ToolContext<PenOptions>): PointerTool {
  let state: PenState = PEN_IDLE;
  let guides: Guide[] = [];
  const near = () => NEAR / ctx.view.get().zoom;
  const snapped = (e: { p: { x: number; y: number }; ctrl: boolean }) => {
    const p = ctx.snap(e.p, e.ctrl);
    guides = p.guides;
    return { x: p.x, y: p.y };
  };
  const show = () => {
    if (!state.nodes.length) return ctx.preview(null);
    const shown = penShown(state, near());
    const layer = centredVector(ctx.doc(), [penPath(ctx.doc(), shown.nodes, shown.closed, ctx.options())]);
    ctx.preview({ layers: [layer], guides, nodes: { nodes: state.nodes, chosen: shown.closed ? 0 : null } });
  };
  const end = (d: PenDone | null) => {
    ctx.preview(null);
    if (!d) return;
    const doc = ctx.doc();
    const layer = centredVector(doc, [penPath(doc, d.nodes, d.closed, ctx.options())]);
    ctx.apply(addLayer(doc, layer, ctx.profile), { select: [layer.id], adding: 'vector', onScope: true });
  };
  return {
    down(e) {
      const doc = ctx.doc();
      const limit = ctx.profile.limits.layers;
      if (!state.nodes.length && doc.layers.length >= limit)
        return void ctx.apply(
          { ok: false, refusal: { kind: 'layers', limit, count: doc.layers.length } },
          { adding: 'vector' },
        );
      const r = penDown(state, snapped(e), { time: performance.now(), tolerance: near() });
      state = r.state;
      if (r.done || !state.nodes.length) end(r.done);
      else show();
    },
    move(e) {
      if (!state.nodes.length) return;
      state = penMove(state, state.pulling ? e.p : snapped(e), PULL / ctx.view.get().zoom);
      show();
    },
    up() {
      state = penUp(state);
      show();
    },
    cancel() {
      state = PEN_IDLE;
      ctx.preview(null);
    },
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const r = penKey(state, e.key);
      state = r.state;
      if (r.done || (r.took && !state.nodes.length)) end(r.done);
      else if (r.took) show();
      return r.took;
    },
  };
}

function PenOptionsBar({ compact }: OptionsProps) {
  const [o, set] = useToolOptions(penTool);
  return (
    <>
      <Switch label="Remplir" checked={o.fill} onChange={fill => set({ fill })} />
      <OptionsMore compact={compact}>
        {inPanel => (
          <OptionSlider
            label="Contour"
            value={o.stroke}
            min={0}
            max={40}
            unit=" px"
            compact={inPanel}
            onChange={stroke => set({ stroke })}
          />
        )}
      </OptionsMore>
    </>
  );
}

export const penTool: ToolDef<PenOptions> = defineTool<PenOptions>({
  id: 'pen',
  label: 'Plume',
  icon: 'penTool',
  group: 'main',
  keys: [{ key: 'p', label: 'Plume' }],
  defaults: { fill: true, stroke: 4 },
  engine: { kind: 'pointer', cursor: 'crosshair' },
  pointer: penSession,
  Options: PenOptionsBar,
  help: {
    body: (
      <>
        <p>
          Un clic pose un point en angle, glisser tire une courbe (deux poignées symétriques). Cliquer le premier point
          ferme la forme : l’intérieur à la couleur principale (« Remplir »), le contour à la secondaire.
        </p>
        <p>
          Entrée ou double-clic : la laisser ouverte. Retour arrière : retirer le dernier point. Échap : tout annuler.
          Ctrl : sans aimantation. Ensuite, l’outil Points retouche chaque point.
        </p>
      </>
    ),
  },
});
