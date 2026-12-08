// A gesture holding the canvas (design.md § 6): while Fabric transforms an object — a move, a resize, a turn, the
// pointer pressed —, anything that discards the active object ends that transform (Fabric's `_discardActiveObject` →
// `endCurrentTransform`), and the rest of the drag does nothing. What the engine is asked meanwhile — the document
// shown again (a picture decoded, a font loaded, a cell flattened, a step made elsewhere), the selection or the mode
// changed — waits for the release: the latest of each kind, run once Fabric has handled the release and reported the
// transform (a microtask later; what was asked since, the transform's own step shown, supersedes what waited).

export type HeldKind = 'mode' | 'show' | 'select';
/** The order of a release: the mode, then the document, then the selection (which reads both). */
const ORDER: readonly HeldKind[] = ['mode', 'show', 'select'];

export class GestureHold {
  private waiting = new Map<HeldKind, () => void>();

  /** `transforming`: Fabric is transforming an object (its `_currentTransform`). */
  constructor(private readonly transforming: () => boolean) {}

  /** `f` now — what of its kind waited is then stale —, or, during a transform, kept as the latest of its kind. */
  run(kind: HeldKind, f: () => void) {
    if (this.transforming()) {
      this.waiting.set(kind, f);
      return;
    }
    this.waiting.delete(kind);
    f();
  }

  /** The pointer released (Fabric's `mouse:up`): what waited runs, after what Fabric queued for the release. */
  release() {
    if (!this.waiting.size) return;
    queueMicrotask(() => {
      for (const kind of ORDER) {
        const f = this.waiting.get(kind);
        if (f) this.run(kind, f);
      }
    });
  }
}
