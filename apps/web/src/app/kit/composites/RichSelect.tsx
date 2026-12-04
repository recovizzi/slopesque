// ?kit: RichSelect — a drop-down list of free options: the trumps of a set (a column in two groups; each option's
// row of cards scrolls while it is hovered), a card among faces (a grid of 3, wider than its button), and read only. Click one to
// open it (its window under the button: ↑ ↓ ← →, Début, Fin, Entrée, Échap). Static data.
import { useState } from 'react';
import { Marquee, RichSelect, type RichOption } from '../../../design';
import { PlayingCard } from '../../../features/cards/PlayingCard';
import { TrumpCard } from '../../../features/cards/tarot/TarotCard';
import { KitItem, TRUMPS } from '../parts';

export const title = 'RichSelect (liste déroulante riche)';
export const order = 88;

type SetId = 'classic' | 'neon' | 'aquarelle';
const SETS: { id: SetId; name: string; who: string }[] = [
  { id: 'classic', name: 'Classique', who: 'par défaut' },
  { id: 'neon', name: 'Néon', who: 'de Léa' },
  { id: 'aquarelle', name: 'Aquarelle', who: 'de Tom' },
];
const head = (s: (typeof SETS)[number]) => (
  <span className="kit-rich-head">
    <b>{s.name}</b> {s.who}
  </span>
);
const trumps = (size: string) => TRUMPS.map(n => <TrumpCard key={n} n={n} className={size} />);
const SET_OPTIONS: RichOption<SetId>[] = SETS.map(s => ({
  id: s.id,
  label: s.id === 'classic' ? s.name : `${s.name}, ${s.who}`,
  group: s.id === 'classic' ? 'Par défaut' : 'Des joueurs',
  node: (
    <>
      {head(s)}
      <Marquee>{trumps('kit-mini')}</Marquee>
    </>
  ),
}));

type FaceId = 'as' | 'dame' | 'dix' | 'sept' | 'roi';
const FACES = [
  { id: 'as', value: 'A', suit: 'S', label: 'As de pique' },
  { id: 'dame', value: 'D', suit: 'H', label: 'Dame de cœur' },
  { id: 'dix', value: '10', suit: 'D', label: '10 de carreau' },
  { id: 'sept', value: '7', suit: 'C', label: '7 de trèfle' },
  { id: 'roi', value: 'R', suit: 'S', label: 'Roi de pique' },
] as const;
const card = (f: (typeof FACES)[number], size: string) => (
  <PlayingCard value={f.value} suit={f.suit} label={f.label} className={size} />
);
const FACE_OPTIONS: RichOption<FaceId>[] = FACES.map(f => ({
  id: f.id,
  label: f.label,
  node: (
    <>
      {card(f, 'kit-back')}
      <span className="kit-rich-name">{f.label}</span>
    </>
  ),
}));

function TrumpsDemo({ disabled }: { disabled?: boolean }) {
  const [set, setSet] = useState<SetId>('neon');
  const s = SETS.find(x => x.id === set)!;
  return (
    <RichSelect
      label="Atouts"
      value={set}
      options={SET_OPTIONS}
      onChange={setSet}
      disabled={disabled}
      face={
        <>
          {head(s)}
          <Marquee run="off">{trumps('kit-micro')}</Marquee>
        </>
      }
    />
  );
}

function FacesDemo() {
  const [face, setFace] = useState<FaceId>('dame');
  const f = FACES.find(x => x.id === face)!;
  return (
    <RichSelect
      label="Carte"
      value={face}
      options={FACE_OPTIONS}
      onChange={setFace}
      columns={3}
      wide
      face={
        <>
          {card(f, 'kit-mini')}
          <span className="kit-rich-name">{f.label}</span>
        </>
      }
    />
  );
}

export default function RichSelectDemo() {
  return (
    <div className="kit-rich">
      <KitItem label="une colonne (les atouts d’un jeu)">
        <TrumpsDemo />
      </KitItem>
      <KitItem label="une grille de 3, plus large que le bouton">
        <FacesDemo />
      </KitItem>
      <KitItem label="lecture seule">
        <TrumpsDemo disabled />
      </KitItem>
    </div>
  );
}
