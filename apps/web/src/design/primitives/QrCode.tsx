// The code QR of an address, drawn as an SVG by React (`.qr-code`, `role="img"` named by `label`): a dark path on a
// white ground with its quiet margin (4 modules, the standard's), black on white in both themes (--pure-black,
// --pure-white: a phone reads it dark or light), its size the width it is given (`size` px, 160 by default; it
// scales). The modules are lib/qr.ts's. A text that no code can hold (or none): nothing drawn.
// Props: value (the text: the address), label (its accessible name: « Code QR du livre »), level (error correction:
// `M`, the default; `Q` or `H` to survive a logo or a print), size, className. Sheet: qr-code.css.
import { qrModules, qrPath, type QrLevel } from '../../lib/qr';
import { cls } from '../cls';

export interface QrCodeProps {
  value: string;
  label: string;
  level?: QrLevel;
  size?: number;
  className?: string;
}

/** The quiet zone around the modules. */
const MARGIN = 4;

export function QrCode({ value, label, level = 'M', size = 160, className }: QrCodeProps) {
  const modules = qrModules(value, level);
  if (!modules) return null;
  const side = modules.length + 2 * MARGIN;
  return (
    <svg
      className={cls('qr-code', className)}
      viewBox={`0 0 ${side} ${side}`}
      width={size}
      height={size}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect className="qr-ground" width={side} height={side} />
      <path className="qr-dark" transform={`translate(${MARGIN} ${MARGIN})`} d={qrPath(modules)} />
    </svg>
  );
}
