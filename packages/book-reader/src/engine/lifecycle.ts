// The canvas watched: its size (a `ResizeObserver`), the loss of its WebGL context and its return (spec « Contexte
// graphique libéré et perte de contexte »: rebuilt from the pictures kept in memory, or, after 5 s, the host told to
// show the 2D reader).
export interface CanvasWatch {
  resize(): void;
  lost(): void;
  restored(): void;
  /** The context did not come back in time. */
  gaveUp(): void;
}

export const RESTORE_MS = 5000;

export function watchCanvas(canvas: HTMLCanvasElement, w: CanvasWatch): () => void {
  const ro = new ResizeObserver(() => w.resize());
  ro.observe(canvas);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const lost = (e: Event) => {
    e.preventDefault();
    w.lost();
    timer = setTimeout(() => w.gaveUp(), RESTORE_MS);
  };
  const restored = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    w.restored();
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  return () => {
    if (timer) clearTimeout(timer);
    ro.disconnect();
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
  };
}
