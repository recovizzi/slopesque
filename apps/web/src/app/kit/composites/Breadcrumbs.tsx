// ?kit: Breadcrumb (openspec add-draw-motion): the trail of levels in a bar of glass, whole, with its main action and
// shortened (« ‹ » and the current level, then the dots of the levels); a click on a level goes up to it.
import { useState } from 'react';
import { Breadcrumb, Button } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Breadcrumb';
export const order = 97;

const LEVELS = ['Projet', 'Personnage', 'Bouche'];

export default function Breadcrumbs() {
  const [depth, setDepth] = useState(2);
  const items = LEVELS.slice(0, depth + 1);
  const apply = (
    <Button size="xs" icon="check" onClick={() => setDepth(Math.max(0, depth - 1))}>
      Appliquer
    </Button>
  );
  return (
    <div className="kit-row kit-photo">
      <KitItem label="trois niveaux, « Appliquer » à sa suite">
        <Breadcrumb label="Niveaux" items={items} onSelect={setDepth} action={apply} />
      </KitItem>
      <KitItem label="un seul niveau">
        <Breadcrumb label="Niveaux" items={LEVELS.slice(0, 1)} onSelect={setDepth} />
      </KitItem>
      <KitItem label="compact : « ‹ », le niveau, les points (●●○)">
        <Breadcrumb label="Niveaux" items={items} levels={3} compact onSelect={setDepth} action={apply} />
      </KitItem>
    </div>
  );
}
