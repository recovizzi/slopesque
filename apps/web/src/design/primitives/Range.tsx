// A slider (`input[type=range]` of design/composites/field.css: no box around it). `onChange` gets the value as a number; its
// track and thumb are the feature's (the colour of Profil: a rainbow).
import type { ComponentProps } from 'react';

export type RangeProps = Omit<ComponentProps<'input'>, 'type' | 'onChange'> & { onChange?: (value: number) => void };

export function Range({ onChange, ...rest }: RangeProps) {
  return <input type="range" {...rest} onChange={e => onChange?.(+e.target.value)} />;
}
