// A clickable area with no look of its own (a card in the hand, a seat's « Exclure ? », a reaction, an emoji or a
// sticker tile, a thumbnail's ✕): a <button type="button">, styled by the feature's class. A control with the library's
// look is a Button, an IconButton, a Choice…
import type { ComponentProps } from 'react';

export type PressableProps = ComponentProps<'button'>;

export const Pressable = (props: PressableProps) => <button type="button" {...props} />;
