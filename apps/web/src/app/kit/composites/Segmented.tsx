// ?kit: Segmented — in a Field; its sizes (xs, md, lg); the width of its row (fill); a disabled option; options that
// wrap.
import { useState } from 'react';
import { Field, Segmented } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Segmented';
export const order = 20;

const KINDS = [
  { value: 'choices', label: 'Choix définis' },
  { value: 'free', label: 'Choix libre' },
  { value: 'gradient', label: 'Gradient' },
] as const;
const VALUES = ['80', '90', '100', '110', '120', '130', '140', '150', '160', 'Capot'] as const;

export default function SegmentedDemo() {
  const [kind, setKind] = useState<'choices' | 'free' | 'gradient'>('choices'),
    [value, setValue] = useState<string>('100');
  const values = VALUES.map(v => ({ value: v, label: v, disabled: v === '80', 'data-v': v }));
  return (
    <div className="kit-col">
      <Field as="div" label="Type de réponse">
        <Segmented value={kind} onChange={setKind} label="Type de réponse" options={[...KINDS]} />
      </Field>
      <KitItem label="lg">
        <Segmented size="lg" value={kind} onChange={setKind} label="Type de réponse" options={[...KINDS]} />
      </KitItem>
      <Field as="div" label="lg, fill : la largeur de sa ligne">
        <Segmented size="lg" fill value={kind} onChange={setKind} label="Type de réponse" options={[...KINDS]} />
      </Field>
      <KitItem label="xs, wrap, 80 désactivé">
        <Segmented size="xs" wrap value={value} onChange={setValue} label="Valeur" options={values} />
      </KitItem>
    </div>
  );
}
