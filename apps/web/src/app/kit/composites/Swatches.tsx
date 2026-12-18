// ?kit: Swatches — a row with « Autre couleur » (its picker in a popover, ringed when the colour is none of them) and
// a row without it, each saying the colour chosen; on a book's swatches.
import { BACKGROUND_SWATCHES, TEXT_SWATCHES } from '@slopesque/book';
import { useState } from 'react';
import { Swatches } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Swatches';
export const order = 46;

function Row({
  label,
  swatches,
  any,
  start,
}: {
  label: string;
  swatches: readonly [string, ...string[]];
  any?: boolean;
  start: string;
}) {
  const [value, setValue] = useState(start);
  return (
    <KitItem label={`${label} : ${value}`}>
      <Swatches label={label} swatches={swatches} value={value} onChange={setValue} any={any} />
    </KitItem>
  );
}

export default function SwatchesKit() {
  return (
    <div className="kit-row kit-top">
      <Row label="Couleur du fond" swatches={BACKGROUND_SWATCHES} any start={BACKGROUND_SWATCHES[1]} />
      <Row label="une autre couleur" swatches={BACKGROUND_SWATCHES} any start={TEXT_SWATCHES[2]} />
      <Row label="Couleur du texte" swatches={TEXT_SWATCHES} start={TEXT_SWATCHES[0]} />
    </div>
  );
}
