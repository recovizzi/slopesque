// ?kit: Switch — on and off (each one turns over), greyed on and off.
import { useState } from 'react';
import { Switch } from '../../../design';

export const title = 'Switch';
export const order = 31;

export default function Switches() {
  const [player, setPlayer] = useState(true),
    [grid, setGrid] = useState(false);
  return (
    <div className="kit-col">
      <Switch label="Afficher le lecteur dans l’en-tête" checked={player} onChange={setPlayer} />
      <Switch label="Aimanter à la grille" checked={grid} onChange={setGrid} />
      <Switch label="Effets sonores des jeux (bientôt)" checked disabled />
      <Switch label="Désactivé, éteint" checked={false} disabled />
    </div>
  );
}
