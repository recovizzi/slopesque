// ?kit: the bare inputs — Checkbox (with its label, disabled, without a label), TextInput, Select (in a Field:
// composites/Fields.tsx).
import { useState } from 'react';
import { Checkbox } from '../../../design';

export const title = 'Checkbox';
export const order = 30;

export default function Inputs() {
  const [checked, setChecked] = useState(true);
  return (
    <div className="kit-col">
      <Checkbox label="Rester ouvert sur toutes les pages" checked={checked} onChange={setChecked} />
      <Checkbox label="Désactivée" checked={false} disabled />
      <Checkbox aria-label="Sans libellé (une ligne de liste)" checked={checked} onChange={setChecked} />
    </div>
  );
}
