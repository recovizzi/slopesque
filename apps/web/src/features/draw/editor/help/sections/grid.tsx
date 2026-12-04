// La grille et les repères.
import type { HelpSection } from '../types';

export const GRID_HELP: HelpSection = {
  id: 'grid',
  title: 'La grille et les repères',
  when: p => p.grid,
  body: () => (
    <>
      <p>
        Le rond de la grille (<kbd>Ctrl+’</kbd>) : aucune aide, <b>grille invisible</b> (les formes s’aimantent à ses
        carreaux de 16 px) ou <b>grille visible</b>.
      </p>
      <p>
        Les <b>repères intelligents</b> (en magenta) apparaissent quand un calque s’aligne sur le bord ou le centre d’un
        autre, ou de la planche. <kbd>Ctrl</kbd> maintenu pendant un geste : sans aimantation.
      </p>
    </>
  ),
};
