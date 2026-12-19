// The code QR of a text as a grid of modules (true: dark), by `qrcode-generator` (MIT): the smallest version that holds
// it, in byte mode (UTF-8); drawn by design/primitives/QrCode.tsx, written as a file by lib/qr-file.ts. The library is
// loaded on demand (`loadQr`: once, a chunk of its own, out of the panel's start), asked for as soon as what shows a
// code loads (the publication), so that it is there when the code is drawn; until then `qrReady()` is false and
// nothing is computed.
import type qrcode from 'qrcode-generator';

type QrMaker = typeof qrcode;

export type QrLevel = 'L' | 'M' | 'Q' | 'H';

/** The quiet zone around the modules, in modules: the standard's. */
export const QR_MARGIN = 4;

let maker: QrMaker | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** Loads the library, once (again after a failure); resolves when it is ready. */
export function loadQr(): Promise<void> {
  loading ??= import('qrcode-generator').then(
    m => {
      maker = m.default;
      listeners.forEach(l => l());
    },
    (e: unknown) => {
      loading = null;
      throw e;
    },
  );
  return loading;
}

/** Whether the library is loaded (`qrModules` can answer). */
export const qrReady = () => maker !== null;

/** Calls `listener` once the library is loaded; returns what stops it. */
export function onQrReady(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The modules, row by row; null for a text too long for any version at this level (or an empty one), or before the
 *  library is loaded. */
export function qrModules(text: string, level: QrLevel = 'M'): boolean[][] | null {
  if (!text || !maker) return null;
  try {
    const qr = maker(0, level);
    qr.addData(text, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
  } catch {
    return null;
  }
}

/** A run of dark modules on a row: its first column, its row, its length. */
export interface QrRun {
  x: number;
  y: number;
  w: number;
}

/** The dark runs of the grid, row by row, left to right. */
export function qrRuns(modules: readonly (readonly boolean[])[]): QrRun[] {
  const runs: QrRun[] = [];
  modules.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      if (!row[x]) {
        x++;
        continue;
      }
      let end = x;
      while (end < row.length && row[end]) end++;
      runs.push({ x, y, w: end - x });
      x = end;
    }
  });
  return runs;
}

/** The dark runs of the grid as an SVG path (`M x y h n v1 h-n z` per run): the whole code in one `d`. */
export function qrPath(modules: readonly (readonly boolean[])[]): string {
  return qrRuns(modules)
    .map(({ x, y, w }) => `M${x} ${y}h${w}v1h-${w}z`)
    .join('');
}
