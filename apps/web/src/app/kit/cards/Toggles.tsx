// ?kit: the card table's toggles (features/cards/TableToggles.tsx) — a chip per colour (a value), a stack of chips
// with a word (the capot), a card per trump (the four suits, « sans atout » with its corners empty, « tout atout »
// with a suit in each corner); each one at rest, chosen (lifted, ringed, marked ✓) and disabled; then on a narrow
// table. Static data: nothing is played.
import { useState } from 'react';
import { ChipStackToggle, ChipToggle, TrumpToggle } from '../../../features/cards/TableToggles';
import type { ChipTone, TrumpKind } from '../../../features/cards/model';
import { KitItem } from '../parts';

export const title = 'Jetons et cartes à choisir';
export const order = 45;

const TONES: [ChipTone, string][] = [
  ['blanc', '80'],
  ['rouge', '100'],
  ['bleu', '120'],
  ['noir', '140'],
  ['violet', '160'],
  ['jaune', '1k'],
];
const TRUMPS: [TrumpKind, string][] = [
  ['S', 'Atout pique'],
  ['H', 'Atout cœur'],
  ['D', 'Atout carreau'],
  ['C', 'Atout trèfle'],
  ['SA', 'Sans atout'],
  ['TA', 'Tout atout'],
];
const none = () => undefined;

function Pieces() {
  const [chip, setChip] = useState('100'),
    [trump, setTrump] = useState<TrumpKind>('H'),
    [capot, setCapot] = useState(false);
  return (
    <>
      <div className="kit-row">
        {TONES.map(([tone, v]) => (
          <KitItem key={tone} label={tone}>
            <ChipToggle tone={tone} value={v} label={`${v} points`} pressed={chip === v} onClick={() => setChip(v)} />
          </KitItem>
        ))}
        <KitItem label="désactivé">
          <ChipToggle tone="blanc" value="90" label="90 points" pressed={false} disabled onClick={none} />
        </KitItem>
      </div>
      <div className="kit-row">
        <KitItem label="ChipStackToggle">
          <ChipStackToggle word="Capot" label="Capot" pressed={capot} onClick={() => setCapot(!capot)} />
        </KitItem>
        <KitItem label="choisi">
          <ChipStackToggle word="Capot" label="Capot" pressed onClick={none} />
        </KitItem>
        <KitItem label="désactivé">
          <ChipStackToggle word="Capot" label="Capot" pressed={false} disabled onClick={none} />
        </KitItem>
      </div>
      <div className="kit-row">
        {TRUMPS.map(([t, label]) => (
          <KitItem key={t} label={label}>
            <TrumpToggle trump={t} label={label} pressed={trump === t} onClick={() => setTrump(t)} />
          </KitItem>
        ))}
        <KitItem label="désactivé">
          <TrumpToggle trump="SA" label="Sans atout" pressed={false} disabled onClick={none} />
        </KitItem>
      </div>
    </>
  );
}

export default function TogglesDemo() {
  return (
    <div className="cards-game">
      <div className="cg-me">
        <Pieces />
      </div>
      <div className="kit-bid narrow">
        <div className="cg-me">
          <Pieces />
        </div>
      </div>
    </div>
  );
}
