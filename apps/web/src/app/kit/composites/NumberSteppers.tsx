// ?kit: NumberStepper — a count of pages that must be even (type 13 and leave), a free count, one disabled.
import { useState } from 'react';
import { Field, NumberStepper } from '../../../design';

export const title = 'NumberStepper';

export default function NumberSteppers() {
  const [pages, setPages] = useState(12),
    [copies, setCopies] = useState(1);
  return (
    <div className="kit-row">
      <Field as="div" label="Nombre de pages (pair)" help="Tape 13 puis quitte le champ.">
        <NumberStepper aria-label="Nombre de pages" min={4} max={40} step={2} value={pages} onChange={setPages} />
      </Field>
      <Field as="div" label="Exemplaires">
        <NumberStepper aria-label="Exemplaires" min={1} value={copies} onChange={setCopies} />
      </Field>
      <Field as="div" label="Verrouillé">
        <NumberStepper aria-label="Verrouillé" value={3} onChange={() => {}} disabled />
      </Field>
    </div>
  );
}
