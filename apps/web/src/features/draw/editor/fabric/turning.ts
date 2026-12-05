// A rotation gesture's cumulative signed turn (add-draw-motion design.md § 5.1: the sense and the turns of an evolving
// layer's rotation come from the gesture, never from a shortest way): each move's change of angle, brought into
// (−180, 180], added up — a gesture past a half turn keeps its sense, one of several turns counts them. Clockwise is
// positive (Fabric's angles, the model's rotation).

/** An angle brought into (−180, 180]. */
const wrap = (a: number) => {
  const r = ((a % 360) + 360) % 360;
  return r > 180 ? r - 360 : r;
};

export class Turning {
  private last: number | null = null;
  private sum = 0;

  /** The object's angle at a move of the gesture; `start`: its angle when the gesture began (read at the first). */
  move(angle: number, start: number) {
    this.sum += wrap(angle - (this.last ?? start));
    this.last = angle;
  }

  /** The gesture's turn (null: it did not turn), the tracker ready for the next gesture. */
  end(): number | null {
    const turned = this.last === null ? null : this.sum;
    this.last = null;
    this.sum = 0;
    return turned;
  }
}
