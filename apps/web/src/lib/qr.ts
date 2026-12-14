// The code QR of a text as a grid of modules (true: dark), by `qrcode-generator` (MIT): the smallest version that holds
// it, in byte mode (UTF-8). Pure; drawn by design/primitives/QrCode.tsx.
import qrcode from 'qrcode-generator';

export type QrLevel = 'L' | 'M' | 'Q' | 'H';

/** The modules, row by row; null for a text too long for any version at this level (or an empty one). */
export function qrModules(text: string, level: QrLevel = 'M'): boolean[][] | null {
  if (!text) return null;
  try {
    const qr = qrcode(0, level);
    qr.addData(text, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
  } catch {
    return null;
  }
}

/** The dark runs of the grid as an SVG path (`M x y h n v1 h-n z` per run): the whole code in one `d`. */
export function qrPath(modules: readonly (readonly boolean[])[]): string {
  const parts: string[] = [];
  modules.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      if (!row[x]) {
        x++;
        continue;
      }
      let end = x;
      while (end < row.length && row[end]) end++;
      parts.push(`M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  return parts.join('');
}
