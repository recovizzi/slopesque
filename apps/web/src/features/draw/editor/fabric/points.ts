// The engine's points mode (the Points tool, spec « Plume et points »): over the chosen vectors and shapes, each node
// (a round) and its handles (dots on their lines), their paths outlined — our own marks painted over the layers, not
// Fabric's path controls: the nodes are the document's (corner, smooth, symmetric; a compound vector's every path;
// a shape's own path), and an edit is the model's operation. A press on a node or a handle chooses the node and drags
// it: the layer follows live (the scene shows the edited document) and the release reports the edit; a double-click
// on a segment adds a node there; a press elsewhere chooses the layer it takes (the chosen one within its bounds,
// even under another: probe.ts grabLayer; else the one under it, or none). The pen's preview shows its
// nodes the same way. Geometry in ../engine/nodes.ts; colours: the theme's.
import type { Canvas, TPointerEventInfo } from 'fabric';
import type { DrawDocument, Id, Pt } from '@slopesque/draw';
import {
  applyNodeEdit,
  boardMarks,
  dragEdit,
  insertAt,
  insertedNode,
  nodeMarks,
  nodeOutlines,
  pickMark,
  pointLayers,
  sameNode,
  type NodeGrab,
  type NodeMark,
} from '../engine/nodes';
import type { ChosenNode, EngineEvents, EngineMode, EngineTheme, NodeEdit, Preview } from '../engine/types';
import type { LayerScene } from './scene';

/** Screen px: how near a press must be to a node or a handle (a segment, for a double-click). */
const PICK = 9;
const SEGMENT = 7;
/** Screen px: a press that moves less is a click (it only chooses the node). */
const STILL = 2;
/** Screen px: a node's round, a handle's dot, the chosen node's round. */
const NODE_R = 4.5;
const HANDLE_R = 3;
const CHOSEN_R = 5.5;

export interface PointsHost {
  /** The engine's state: its mode, Space held, the document shown, the chosen layers, the colours. */
  now(): {
    mode: EngineMode;
    space: boolean;
    doc: DrawDocument | null;
    wanted: readonly Id[];
    theme: EngineTheme | null;
  };
  /** The layer a press at `p` takes (the chosen one first). */
  grab(p: Pt): Id | null;
  emit(f: (l: EngineEvents) => void): void;
}

export class PointsMode {
  private chosen: ChosenNode | null = null;
  private grab: (NodeGrab & { from: Pt }) | null = null;
  private edit: NodeEdit | null = null;
  /** The document shown while a drag lasts (the edit made live). */
  private live: DrawDocument | null = null;
  private pen: { marks: NodeMark[]; chosen: number | null } | null = null;

  constructor(
    private readonly canvas: Canvas,
    private readonly scene: LayerScene,
    private readonly host: PointsHost,
  ) {
    canvas.on('mouse:down', o => this.down(o));
    canvas.on('mouse:move', o => this.move(o));
    canvas.on('mouse:up', () => this.up());
    canvas.on('mouse:dblclick', o => this.double(o));
    canvas.on('after:render', ({ ctx }) => {
      if (ctx === canvas.getContext()) this.paint(ctx);
    });
  }

  choose(n: ChosenNode | null) {
    if (sameNode(n, this.chosen)) return;
    this.chosen = n;
    this.canvas.requestRenderAll();
  }

  /** The pen's nodes (null: none). */
  previewNodes(p: Preview['nodes'] | null) {
    this.pen = p ? { marks: boardMarks(p.nodes), chosen: p.chosen } : null;
  }

  private active() {
    return this.host.now().mode.kind === 'points' && !this.host.now().space;
  }
  private layers(doc = this.live ?? this.host.now().doc) {
    return doc ? pointLayers(doc, this.host.now().wanted) : [];
  }
  private tolerance(px: number) {
    return px / this.canvas.getZoom();
  }
  private at = (o: TPointerEventInfo): Pt => ({ x: o.scenePoint.x, y: o.scenePoint.y });

  private down(o: TPointerEventInfo) {
    if (!this.active()) return;
    const p = this.at(o);
    const grab = pickMark(nodeMarks(this.layers()), p, this.tolerance(PICK));
    if (grab) {
      this.grab = { ...grab, from: p };
      return this.chooseAndTell(grab.node);
    }
    const id = this.host.grab(p);
    this.chooseAndTell(null);
    const wanted = this.host.now().wanted;
    if (!(id && wanted.length === 1 && wanted[0] === id)) this.host.emit(l => l.selection?.(id ? [id] : []));
  }

  private move(o: TPointerEventInfo) {
    if (!this.active()) return;
    const p = this.at(o);
    const doc = this.host.now().doc;
    if (!this.grab || !doc) {
      const over = pickMark(nodeMarks(this.layers()), p, this.tolerance(PICK));
      if (over) this.canvas.setCursor('move');
      return;
    }
    const layer = doc.layers.find(l => l.id === this.grab?.node.id);
    const { from } = this.grab;
    if (!layer || (!this.edit && Math.hypot(p.x - from.x, p.y - from.y) < this.tolerance(STILL))) return;
    this.edit = dragEdit(layer, this.grab, p);
    this.live = applyNodeEdit(doc, this.edit);
    this.scene.show(this.live);
    this.canvas.setCursor('move');
    this.canvas.requestRenderAll();
  }

  private up() {
    const edit = this.edit;
    const doc = this.host.now().doc;
    this.grab = this.edit = this.live = null;
    if (!edit || !doc) return;
    this.scene.show(doc); // the document as it is: the edit comes back through it
    this.host.emit(l => l.nodeEdited?.(edit));
  }

  private double(o: TPointerEventInfo) {
    if (!this.active()) return;
    const p = this.at(o);
    const layers = this.layers();
    if (pickMark(nodeMarks(layers), p, this.tolerance(PICK))) return;
    const edit = insertAt(layers, p, this.tolerance(SEGMENT));
    if (!edit) return;
    this.host.emit(l => l.nodeEdited?.(edit));
    this.chooseAndTell(insertedNode(edit));
  }

  private chooseAndTell(n: ChosenNode | null) {
    if (sameNode(n, this.chosen)) return;
    this.choose(n);
    this.host.emit(l => l.nodeChosen?.(n));
  }

  /** Over everything: the chosen layers' paths and points in points mode, the pen's points. */
  private paint(ctx: CanvasRenderingContext2D) {
    const theme = this.host.now().theme;
    const points = this.host.now().mode.kind === 'points';
    if (!theme || (!points && !this.pen)) return;
    const layers = points ? this.layers() : [];
    const v = this.canvas.viewportTransform;
    const z = this.canvas.getZoom();
    ctx.save();
    ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
    ctx.lineWidth = 1 / z;
    ctx.strokeStyle = theme.accent;
    for (const d of nodeOutlines(layers)) ctx.stroke(new Path2D(d));
    const marks = points ? nodeMarks(layers) : [];
    for (const m of marks) dot(ctx, m, theme, z, sameNode(m.node, this.chosen));
    this.pen?.marks.forEach((m, i) => dot(ctx, m, theme, z, i === this.pen?.chosen));
    ctx.restore();
  }
}

/** A node and its handles: the lines, the handles' dots, the node's round (the chosen one filled). */
function dot(ctx: CanvasRenderingContext2D, m: NodeMark, theme: EngineTheme, z: number, chosen: boolean) {
  for (const h of [m.in, m.out]) {
    if (!h) continue;
    ctx.beginPath();
    ctx.moveTo(m.p.x, m.p.y);
    ctx.lineTo(h.x, h.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(h.x, h.y, HANDLE_R / z, 0, 2 * Math.PI);
    ctx.fillStyle = theme.accent;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(m.p.x, m.p.y, (chosen ? CHOSEN_R : NODE_R) / z, 0, 2 * Math.PI);
  ctx.fillStyle = chosen ? theme.accent : theme.handle;
  ctx.fill();
  ctx.lineWidth = 1.5 / z;
  ctx.stroke();
  ctx.lineWidth = 1 / z;
}
