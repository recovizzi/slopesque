// ?kit: my hand in a fan (features/cards/Hand.tsx) — chosen cards (click one), greyed ones that can't be played, a
// card just taken that glows. Static data: nothing is dealt.
import { useState } from 'react';
import { Note } from '../../../design';
import { Hand } from '../../../features/cards/Hand';
import { PlayingCard } from '../../../features/cards/PlayingCard';
import type { Suit } from '../../../features/cards/model';

export const title = 'Main';
export const order = 20;

const CARDS: { value: string; suit: Suit; name: string; off?: boolean; fresh?: boolean }[] = [
  { value: '3', suit: 'C', name: '3 de trèfle', off: true },
  { value: '5', suit: 'D', name: '5 de carreau', off: true },
  { value: '8', suit: 'S', name: '8 de pique' },
  { value: 'V', suit: 'H', name: 'Valet de cœur' },
  { value: 'V', suit: 'S', name: 'Valet de pique' },
  { value: 'D', suit: 'D', name: 'Dame de carreau', fresh: true },
  { value: 'R', suit: 'C', name: 'Roi de trèfle' },
  { value: 'A', suit: 'H', name: 'As de cœur' },
  { value: '2', suit: 'S', name: '2 de pique' },
];

export default function HandDemo() {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set(['V-H', 'V-S']));
  const pick = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };
  return (
    <div className="cards-game">
      <div className="cg-me">
        <Hand
          cards={CARDS.map(c => ({
            id: `${c.value}-${c.suit}`,
            face: <PlayingCard value={c.value} suit={c.suit} label={c.name} />,
            selected: chosen.has(`${c.value}-${c.suit}`),
            off: c.off,
            fresh: c.fresh,
          }))}
          onPick={pick}
        />
      </div>
      <Note>Choisies : levées et cerclées (un clic) ; grisées : injouables ; la Dame de carreau vient d'arriver.</Note>
    </div>
  );
}
