// A text box on Fabric (a text layer with a `box`; the model's geometry/text-box.ts): Fabric's Textbox the size of the
// box, its lines at its top, its middle or its bottom (`valign`: the room under them, none, half or all of it above;
// the caret and a click count it too), wrapped by the model's `wrapLine` with the editor's measure — the lines
// the fitting, the bounds and the SVG count —, at the layer's size times the fitting's scale. The writer (text.ts)
// writes it in place: each change fits the text again (`refit`), the box never moves nor grows. Its handles are any
// layer's: a gesture's scale goes into the box (the model's setTransform), the text wraps again at its size.
import { controlsUtils, Textbox, type TextboxProps } from 'fabric';
import { layoutText, wrapLine, type TextLayer } from '@slopesque/draw';
import { currentMeasure } from '../fonts/measure';

type Boxed = TextLayer & { box: NonNullable<TextLayer['box']> };

export const isBoxed = (l: TextLayer): l is Boxed => l.box !== null;

export class BoxText extends Textbox {
  /** The layer whose box and style it draws (its text: the object's own, as written). */
  declare boxed: Boxed | undefined;

  /** Every object's handles (a side scales, as any layer's: the model folds the scale into the box), never the
   *  Textbox's own, which change its width behind the model's back. */
  static override createControls() {
    return { controls: controlsUtils.createObjectDefaultControls() };
  }

  /** A text box for this layer (`text`: what it shows, the layer's by default). */
  static of(l: Boxed, options: Partial<TextboxProps>, text = l.text): BoxText {
    const obj = new BoxText(text, { ...options, width: l.box.w });
    obj.boxed = l;
    obj.refit();
    return obj;
  }

  /** The fitting of the text as it is now: the layer's size times its scale, laid out again. */
  refit() {
    const l = this.boxed;
    if (!l) return;
    const { scale } = layoutText({ ...l, text: this.text }, currentMeasure());
    this.set({ fontSize: l.size * scale, width: l.box.w });
    this.initDimensions();
    this.setCoords();
  }

  /** The model's lines: each written line wrapped at the box's width, at the size drawn. */
  override _wrapText(lines: string[], desiredWidth: number): string[][] {
    const l = this.boxed;
    if (!l) return super._wrapText(lines, desiredWidth);
    const measure = currentMeasure();
    const point = { ...l, box: null };
    const k = this.fontSize / l.size;
    const width = (run: string) => measure({ ...point, text: run }).w;
    return lines.flatMap(line => wrapLine(line, desiredWidth / k, width).map(p => this.graphemeSplit(p)));
  }

  /** The first line's top: the box's, lowered by the room its `valign` gives (Fabric's drawing, caret and clicks all
   *  start there). */
  override _getTopOffset(): number {
    const top = -this.height / 2;
    const valign = this.boxed?.box.valign ?? 'top';
    if (valign === 'top') return top;
    const room = Math.max(0, this.height - this.calcTextHeight());
    return top + (valign === 'center' ? room / 2 : room);
  }

  /** The box's size, whatever the text's: its lines placed by `_getTopOffset`. */
  override initDimensions() {
    super.initDimensions();
    const l = this.boxed;
    if (!l || !this.initialized) return;
    this.width = l.box.w;
    this.height = l.box.h;
  }
}
