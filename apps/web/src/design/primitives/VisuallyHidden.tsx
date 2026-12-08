// Text for a screen reader only (`.visually-hidden`): out of the sight and the layout flow, still read — a live region
// that says what a drag did, a label no one sees. The attributes go to the <span> (`role`, `aria-live`…). Sheet:
// visually-hidden.css.
import type { ComponentProps } from 'react';
import { cls } from '../cls';

export const VisuallyHidden = ({ className, ...rest }: ComponentProps<'span'>) => (
  <span className={cls('visually-hidden', className)} {...rest} />
);
