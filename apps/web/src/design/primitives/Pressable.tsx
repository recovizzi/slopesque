// A clickable area with no look of its own (a card in the hand, a seat's « Exclure ? », a reaction, an emoji or a
// sticker tile, a thumbnail's ✕): a <button type="button">, styled by the feature's class. `bare`: the button's own
// look taken off (no padding, border or background; a pointer), for an area that is a title, a card, a line of text
// (pressable.css). A control with the library's look is a Button, an IconButton, a Choice…
import type { ComponentProps } from 'react';
import { cls } from '../cls';

export type PressableProps = ComponentProps<'button'> & { bare?: boolean };

export const Pressable = ({ bare, className, ...props }: PressableProps) => (
  <button type="button" className={cls(bare && 'pressable-bare', className) || undefined} {...props} />
);
