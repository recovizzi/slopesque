import type { CSSProperties } from 'react';

// Class names joined, the falsy ones left out: cls('btn', ghost && 'ghost', className).
export const cls = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

/** Custom properties as an inline style, typed: cssVars({ c: color, p: 0.5 }) is { '--c': color, '--p': 0.5 }; one
 *  left undefined or null is not written. `style` adds plain properties. Outside design/, the one way to set a custom
 *  property inline (no `as CSSProperties` there: scripts/check-source.mjs). */
export function cssVars(
  vars: Record<string, string | number | null | undefined>,
  style?: CSSProperties,
): CSSProperties {
  const custom: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(vars)) if (value != null) custom[`--${name}`] = value;
  return { ...style, ...custom } as CSSProperties;
}
