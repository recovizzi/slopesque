// The colours the covers derive (spec F-062, F-069b): a colour read from the drawing's `#rrggbbaa` or the book's
// `#rrggbb`, lightened towards white (the endpapers' « auto »), and the ink that reads best on it (the spine's text).

/** What a cover with no background (transparent) is taken as: white paper. */
export const PAPER = '#ffffff';

const HEX = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;

/** `#rrggbb` (lower case) of a `#rrggbb` or `#rrggbbaa` colour; a transparent, missing or unreadable one is paper. */
export function solidOf(colour: string | null): string {
  const m = colour ? HEX.exec(colour) : null;
  if (!m || m[2]?.toLowerCase() === '00') return PAPER;
  return `#${m[1].toLowerCase()}`;
}

const channels = (hex: string): [number, number, number] => {
  const n = Number.parseInt(solidOf(hex).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const hexOf = (c: readonly number[]) =>
  `#${c
    .map(v =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** The colour mixed with white: `amount` 0 keeps it, 1 is white. */
export const lighten = (colour: string, amount: number): string =>
  hexOf(channels(colour).map(v => v + (255 - v) * Math.min(1, Math.max(0, amount))));

/** The relative luminance (WCAG 2) of a colour. */
export function luminance(colour: string): number {
  const [r, g, b] = channels(colour).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** The darker and the lighter ink a cover's words are written in. */
export const DARK_INK = '#222222';
export const LIGHT_INK = '#ffffff';

/** The ink of the two that contrasts most with the colour. */
export function inkOn(colour: string): string {
  const l = luminance(colour);
  return contrast(l, luminance(DARK_INK)) >= contrast(l, luminance(LIGHT_INK)) ? DARK_INK : LIGHT_INK;
}
