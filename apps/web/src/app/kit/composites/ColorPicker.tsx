// ?kit: ColorPicker — without opacity (a colour of the Dessin's nuancier) and with it (its advanced colour), each one
// saying the value it gives; under them, a grey (it keeps its hue) and a colour half transparent.
import { useState } from 'react';
import { ColorPicker } from '../../../design';
import { KitItem } from '../parts';

export const title = 'ColorPicker';
export const order = 45;

function Picker({ start, alpha, label }: { start: string; alpha?: boolean; label: string }) {
  const [value, setValue] = useState(start);
  return (
    <KitItem label={`${label} : ${value}`}>
      <ColorPicker className="kit-color-picker" value={value} onChange={setValue} alpha={alpha} label={label} />
    </KitItem>
  );
}

export default function ColorPickers() {
  return (
    <div className="kit-row kit-top">
      <Picker label="sans opacité" start="#ffcc33ff" />
      <Picker label="avec opacité" start="#5b5bd6b3" alpha />
      <Picker label="un gris" start="#8a8a8aff" />
    </div>
  );
}
