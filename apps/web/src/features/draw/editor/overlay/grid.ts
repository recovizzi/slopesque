// The grid's settings, in the order Ctrl+’ goes round them (spec « Grille, aimantation et repères »).
import { setView, type DrawDocument } from '@slopesque/draw';
import type { IconName } from '../../../../design';

type Grid = DrawDocument['view']['grid'];

export const GRID_CHOICES: readonly { grid: Grid; icon: IconName; label: string; tip: string }[] = [
  { grid: 'off', icon: 'gridOff', label: 'Aucune grille', tip: 'Grille : aucune' },
  { grid: 'hidden', icon: 'magnet', label: 'Grille invisible', tip: 'Grille invisible, aimantée' },
  { grid: 'visible', icon: 'grid', label: 'Grille visible', tip: 'Grille visible, aimantée' },
];

/** The grid's next setting: none → invisible (snapping) → visible → none. */
export const nextGrid = (doc: DrawDocument) =>
  setView(doc, {
    grid: GRID_CHOICES[(GRID_CHOICES.findIndex(c => c.grid === doc.view.grid) + 1) % GRID_CHOICES.length].grid,
  });
