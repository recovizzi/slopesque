// A card game's results in the foreground (openspec card-games, « Résultats d'une donne au premier plan »): over the
// felt and my side (watching: the felt only, « Prendre une place » usable), under the table's header (its rules' ⓘ
// and « Quitter la table » stay usable), on a backdrop that
// darkens the table, its panel centred (scrolled inside when too tall: a ScrollArea, `.cg-results-box`, that has the
// panel's frame — its shadow, its corners). A direct child of `.cards-game`: its layer is
// the table's last one (`--cg-z-results`, cards.css), over the seats, the tricks seen again and the announcements.
// `label` names the dialog (« Fin de la donne »); `children`: the `ResultsPanel` (`.cg-results`).
import type { ReactNode } from 'react';
import { ScrollArea } from '../../design';

export const TableResults = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="cg-overlay" role="dialog" aria-label={label}>
    <ScrollArea className="cg-results-box" viewClassName="cg-results-view">
      {children}
    </ScrollArea>
  </div>
);
