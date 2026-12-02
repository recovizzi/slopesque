// ?kit: Sortable — a list whose rows move by their handle (grip): grabbed with the pointer (the others slide aside),
// or at the keyboard (the handle focused, ↑ ↓ move the row, its rank said by a live region).
import { useState } from 'react';
import { SortHandle, useSortable } from '../../../design';

export const title = 'Sortable';
export const order = 95;

export default function Sortables() {
  const [items, setItems] = useState(['Pizza', 'Sushi', 'Couscous', 'Burger']);
  const { attach, handleProps, live } = useSortable({
    count: items.length,
    onMove: (from, to) =>
      setItems(a => {
        const out = a.filter((_, k) => k !== from);
        out.splice(to, 0, a[from]!);
        return out;
      }),
    describe: (to, count) => `Choix ${to + 1} sur ${count}`,
  });
  return (
    <div className="kit-col">
      <ol className="kit-sortable" ref={attach}>
        {items.map((x, i) => (
          <li key={x} className="kit-sortable-row">
            <SortHandle {...handleProps(i)} label="Déplacer le choix" />
            <span>{x}</span>
          </li>
        ))}
      </ol>
      {live}
    </div>
  );
}
