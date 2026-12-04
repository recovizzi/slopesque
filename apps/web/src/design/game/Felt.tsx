// The green felt of the card games (`.felt`, openspec add-decks-app, « Le tapis des cartes »): its radial gradient
// (--felt → --felt-dark), its rim and depth (an inset shadow, --felt-shadow), its content clipped. Its colours are the
// theme's tokens, shared with the card table (features/cards/cards.css: --cg-felt… are the same values). A surface
// only: its owner places what it holds (absolutely, in a flex row…), sets its size, its events and a ref.
//   size   `lg` (the default: a table, a stage; --radius-2xl) or `sm` (a small strip: --radius-lg, a little padding)
// The other attributes go to the <div> (className, style, onDragOver, onDrop, data-*, aria-*…). Sheet: felt.css; its
// custom properties --felt-radius (its corners) and --felt-pad (its padding), set on the owner's class to change them.
import type { HTMLAttributes, Ref } from 'react';
import { cls } from '../cls';

export interface FeltProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  size?: 'lg' | 'sm';
}

export const Felt = ({ size = 'lg', className, ...rest }: FeltProps) => (
  <div className={cls('felt', size === 'sm' && 'sm', className)} {...rest} />
);
