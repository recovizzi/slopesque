// A block on the glass surface (glass.css: a dark ink, translucent over the page blurred behind it, light text and
// icons, the same in both themes, opaque without backdrop-filter) — the very surface of IconButton tone="glass" and
// Toolbar tone="glass", for a box or a bar laid over a picture (the image viewer's info box and reply bar). Inside,
// a TextInput is dark, its text light, its placeholder readable; an IconButton light, pressed in the accent; a Menu,
// a Segmented, a Switch… in the glass's colours (glass.css: the theme's tokens redefined, one rule). Props: `as` (the
// element: `div` by default, `form`, `section`…), `className` (its place, padding and radius: set by its user), the
// other attributes go to the element. CSS custom property: --glass-opacity (glass.css). Class: `.glass`.
import type { ComponentProps, ElementType } from 'react';
import { cls } from '../cls';

export type GlassProps = ComponentProps<'div'> & { as?: ElementType };

export const Glass = ({ as: Tag = 'div', className, ...rest }: GlassProps) => (
  <Tag className={cls('glass', className)} {...rest} />
);
