// The code QR of an address, drawn as an SVG by React (`.qr-code`, `role="img"` named by `label`): a dark path on a
// white ground with its quiet margin (4 modules, the standard's), black on white in both themes (--pure-black,
// --pure-white: a phone reads it dark or light), its size the width it is given (`size` px, 160 by default; it
// scales). The modules are lib/qr.ts's, its library loaded on demand: until it is there (asked for here if no one did
// before), the white ground of the same size; then the code. A text that no code can hold (or none): nothing drawn.
// Props: value (the text: the address), label (its accessible name: « Code QR du livre »), level (error correction:
// `M`, the default; `Q` or `H` to survive a logo or a print), size, className. Sheet: qr-code.css.
import { useEffect, useSyncExternalStore } from 'react';
import { loadQr, onQrReady, qrModules, qrPath, qrReady, type QrLevel } from '../../lib/qr';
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

/** The side of the smallest code (version 1) and its margin: the ground shown while the library loads. */
const WAITING_SIDE = 21 + 2 * MARGIN;

export function QrCode({ value, label, level = 'M', size = 160, className }: QrCodeProps) {
  const ready = useSyncExternalStore(onQrReady, qrReady, () => false);
  useEffect(() => {
    if (!ready) void loadQr().catch(() => {});
  }, [ready]);
  if (!value) return null;
  const modules = ready ? qrModules(value, level) : null;
  if (ready && !modules) return null;
  const side = modules ? modules.length + 2 * MARGIN : WAITING_SIDE;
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
      {modules && <path className="qr-dark" transform={`translate(${MARGIN} ${MARGIN})`} d={qrPath(modules)} />}
    </svg>
  );
}
