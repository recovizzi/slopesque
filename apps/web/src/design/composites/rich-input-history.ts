// RichInput's undo and redo (openspec add-stickers-app, design 13): the browser cannot undo what a script wrote in a
// contenteditable, so the field keeps its own steps. Typing joins the step before it until a pause of GROUP_MS; a
// paste, a cut, a drop or a picture erased is a step of its own; a value set from outside clears it all.
const GROUP_MS = 1000;
const MOST = 100;

export class FieldHistory {
  private past: string[] = [];
  private future: string[] = [];
  private typedAt = 0;

  /** The text before a change kept as a step (`typed`: joined to the typing just before, if any). */
  keep(before: string, typed: boolean, now = Date.now()) {
    if (!typed || now - this.typedAt > GROUP_MS || !this.past.length) this.past.push(before);
    if (this.past.length > MOST) this.past.shift();
    this.future = [];
    this.typedAt = typed ? now : 0;
  }

  clear() {
    this.past = [];
    this.future = [];
    this.typedAt = 0;
  }

  /** The text an undo (or a redo) goes back to, `current` kept for the way back; undefined when there is none. */
  back(current: string, redo: boolean): string | undefined {
    const [from, to] = redo ? [this.future, this.past] : [this.past, this.future];
    const text = from.pop();
    if (text !== undefined) to.push(current);
    this.typedAt = 0;
    return text;
  }
}
