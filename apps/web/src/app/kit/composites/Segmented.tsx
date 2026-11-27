// ?kit: Segmented, in a Field.
import { useState } from 'react';
import { Field, Segmented } from '../../../design';

export const title = 'Segmented';
export const order = 20;

const KINDS = [
  { value: 'choices', label: 'Choix définis' },
  { value: 'free', label: 'Choix libre' },
  { value: 'gradient', label: 'Gradient' },
] as const;

export default function SegmentedDemo() {
  const [kind, setKind] = useState<'choices' | 'free' | 'gradient'>('choices');
  return (
    <div className="kit-col">
      <Field as="div" label="Type de réponse">
        <Segmented value={kind} onChange={setKind} label="Type de réponse" options={[...KINDS]} />
      </Field>
    </div>
  );
}
