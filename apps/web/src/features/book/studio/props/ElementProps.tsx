// The chosen element of the page open (openspec add-book-app, book-app « Propriétés de la page, du livre et des
// sons »; spec F-054): its place and size in millimetres from the finished page's top left corner, its rotation, its
// opacity, its lock, its order among the layers, « Important pour l'impression » — each change applied by the
// editor's handle, a step of its history (undone like a gesture). One element at a time; a pinned background keeps
// its place under the others.
import { mm, PX_PER_MM, trimBoxPx, type Book, type Page } from '@slopesque/book';
import {
  layerBounds,
  moveLayer,
  setLocked,
  setOpacity,
  setTransform,
  type DrawDocument,
  type Id,
} from '@slopesque/draw';
import { Button, Field, NumberStepper, Switch } from '../../../../design';
import type { DrawEditorHandle } from '../../../draw/editor';

export interface ElementPropsProps {
  book: Book;
  index: number;
  page: Page;
  id: Id;
  editor: DrawEditorHandle | null;
  onImportant(on: boolean): void;
}

const round = (n: number) => Math.round(n);

export function ElementProps({ book, index, page, id, editor, onImportant }: ElementPropsProps) {
  const at = page.draw.layers.findIndex(l => l.id === id);
  const layer = page.draw.layers[at];
  const box = layer ? layerBounds(layer, undefined, page.draw.canvas) : null;
  if (!layer || !box || !editor) return null;
  const trim = trimBoxPx(book, index);
  const apply = (op: (d: DrawDocument) => DrawDocument) => editor.apply(op);
  const { t } = layer;
  /** The layer moved so its box's left (top) edge is at `v` mm from the page's. */
  const place = (axis: 'x' | 'y', v: number) => {
    const d = (axis === 'x' ? trim.x - box.x : trim.y - box.y) + v * PX_PER_MM;
    apply(doc => setTransform(doc, id, { [axis]: t[axis] + d }));
  };
  /** The layer scaled so its box is `v` mm wide (high). */
  const size = (axis: 'w' | 'h', v: number) => {
    const now = axis === 'w' ? box.w : box.h;
    if (now <= 0 || v <= 0) return;
    const k = (v * PX_PER_MM) / now;
    apply(doc =>
      setTransform(
        doc,
        id,
        t.lockRatio
          ? { scaleX: t.scaleX * k, scaleY: t.scaleY * k }
          : axis === 'w'
            ? { scaleX: t.scaleX * k }
            : { scaleY: t.scaleY * k },
      ),
    );
  };
  const pinned = layer.pin === 'bottom';
  const top = page.draw.layers.length - 1;
  const floor = page.draw.layers[0]?.pin === 'bottom' ? 1 : 0;
  const locked = layer.locked;
  return (
    <section className="mph-element" aria-label="Élément choisi">
      <p className="mph-element-name">{layer.name}</p>
      <div className="mph-element-grid">
        <Field as="div" label="X (mm)">
          <NumberStepper
            aria-label="Position X en mm"
            value={round(mm(box.x - trim.x))}
            min={-1000}
            max={1000}
            disabled={locked}
            onChange={v => place('x', v)}
          />
        </Field>
        <Field as="div" label="Y (mm)">
          <NumberStepper
            aria-label="Position Y en mm"
            value={round(mm(box.y - trim.y))}
            min={-1000}
            max={1000}
            disabled={locked}
            onChange={v => place('y', v)}
          />
        </Field>
        <Field as="div" label="Largeur (mm)">
          <NumberStepper
            aria-label="Largeur en mm"
            value={round(mm(box.w))}
            min={1}
            max={2000}
            disabled={locked}
            onChange={v => size('w', v)}
          />
        </Field>
        <Field as="div" label="Hauteur (mm)">
          <NumberStepper
            aria-label="Hauteur en mm"
            value={round(mm(box.h))}
            min={1}
            max={2000}
            disabled={locked}
            onChange={v => size('h', v)}
          />
        </Field>
        <Field as="div" label="Rotation (°)">
          <NumberStepper
            aria-label="Rotation en degrés"
            value={round(t.rotation)}
            min={-180}
            max={180}
            disabled={locked}
            onChange={v => apply(doc => setTransform(doc, id, { rotation: v }))}
          />
        </Field>
        <Field as="div" label="Opacité (%)">
          <NumberStepper
            aria-label="Opacité en pour cent"
            value={round(layer.opacity * 100)}
            min={0}
            max={100}
            disabled={locked}
            onChange={v => apply(doc => setOpacity(doc, id, v / 100))}
          />
        </Field>
      </div>
      <Switch checked={locked} label="Verrouillé" onChange={on => apply(doc => setLocked(doc, id, on))} />
      <Switch checked={page.important.includes(id)} label="Important pour l’impression" onChange={onImportant} />
      {!pinned && (
        <div className="mph-element-order" role="group" aria-label="Ordre">
          <Button
            size="sm"
            variant="ghost"
            icon="toBack"
            disabled={at <= floor}
            onClick={() => apply(doc => moveLayer(doc, id, floor))}
          >
            Tout en bas
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon="layerDown"
            disabled={at <= floor}
            onClick={() => apply(doc => moveLayer(doc, id, at - 1))}
          >
            Descendre
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon="layerUp"
            disabled={at >= top}
            onClick={() => apply(doc => moveLayer(doc, id, at + 1))}
          >
            Monter
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon="toFront"
            disabled={at >= top}
            onClick={() => apply(doc => moveLayer(doc, id, top))}
          >
            Tout en haut
          </Button>
        </div>
      )}
    </section>
  );
}
