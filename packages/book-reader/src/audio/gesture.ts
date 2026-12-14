// The first gesture of the reader (spec « Le son après un premier geste », F-176): a press anywhere (a click, a touch,
// the start of a turn) or a key starts the book's sound, as the browsers require. The sound control is apart: its
// first click starts the sound itself (and must not then mute it), as does `M`.
export function onFirstGesture(target: Window | HTMLElement, apart: HTMLElement | null, start: () => void): () => void {
  const stop = () => {
    target.removeEventListener('pointerdown', take, true);
    target.removeEventListener('keydown', take, true);
  };
  function take(e: Event) {
    if (apart && e.target instanceof Node && apart.contains(e.target)) return;
    if (
      e instanceof KeyboardEvent &&
      (e.key.toLowerCase() === 'm' || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key))
    )
      return;
    stop();
    start();
  }
  target.addEventListener('pointerdown', take, true);
  target.addEventListener('keydown', take, true);
  return stop;
}
