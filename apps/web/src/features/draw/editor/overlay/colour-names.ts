// The two colours' names, as the bar, the swatches and the advanced colour say them.
import type { ColourRole } from '@slopesque/draw';

export const COLOUR_NAMES: Record<ColourRole, { label: string; short: string; tip: string }> = {
  primary: { label: 'Couleur principale', short: 'Principale', tip: 'Principale : l’intérieur, le pinceau' },
  secondary: { label: 'Couleur secondaire', short: 'Secondaire', tip: 'Secondaire : le contour, le texte' },
};
