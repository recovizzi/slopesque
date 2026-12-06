// ?kit: CrownRating — live (a click, a drag, the keys): not rated yet, rated (half crowns), with the others' average
// (mine above it: the line in my crowns; mine below: the faded gold beyond them), 0 with an average, large, greyed.
import { useState } from 'react';
import { CrownRating, type CrownRatingProps } from '../../../design';
import { KitItem } from '../parts';

export const title = 'CrownRating';
export const order = 73;

function Live({ start, ...props }: Omit<CrownRatingProps, 'value' | 'onChange'> & { start: number | null }) {
  const [v, setV] = useState(start);
  return <CrownRating value={v} onChange={setV} {...props} />;
}

export default function CrownRatings() {
  return (
    <>
      <div className="kit-row">
        <KitItem label="sans avis">
          <Live start={null} label="Envie, sans avis" />
        </KitItem>
        <KitItem label="7/10">
          <Live start={7} label="Envie notée" />
        </KitItem>
        <KitItem label="10/10">
          <Live start={10} label="Envie pleine" />
        </KitItem>
      </div>
      <div className="kit-row">
        <KitItem label="7, les autres 6,4">
          <Live start={7} others={6.4} label="Envie au-dessus de la moyenne" />
        </KitItem>
        <KitItem label="3, les autres 8,4">
          <Live start={3} others={8.4} label="Envie sous la moyenne" />
        </KitItem>
        <KitItem label="0, les autres 5,5">
          <Live start={0} others={5.5} label="Aucune envie" />
        </KitItem>
      </div>
      <div className="kit-row">
        <KitItem label="lg">
          <Live start={9} others={6.8} size="lg" label="Envie en grand" />
        </KitItem>
        <KitItem label="désactivée">
          <Live start={6} others={7.2} disabled label="Envie grisée" data-tip="Pas de connexion au serveur." />
        </KitItem>
      </div>
    </>
  );
}
