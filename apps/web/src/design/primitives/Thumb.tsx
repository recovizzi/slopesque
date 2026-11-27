// A picture thumbnail, with the app's one way to remove a picture: the round button in its corner (`onRemove`).
// Props: `src`, `alt` (empty by default: decorative), `fit` (`cover`, or `contain` for a sticker), `size` (`sm` 32 px,
// `md` 40 px, `lg` 64 px), `shape` (`square`, `round`), `onRemove` (shows the button), `removeLabel` (its accessible
// label and title, « Retirer l'image » by default), `className`, `children` (shown instead of the image: a player's
// Avatar, for the profile photo; then `src` is left out). CSS custom properties: `--thumb-size`.
// Sheet: thumb.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Icon } from './Icon';

export interface ThumbProps {
  src?: string;
  children?: ReactNode;
  alt?: string;
  fit?: 'cover' | 'contain';
  size?: 'sm' | 'md' | 'lg';
  shape?: 'square' | 'round';
  onRemove?: () => void;
  removeLabel?: string;
  className?: string;
}

export function Thumb({
  src,
  alt = '',
  fit = 'cover',
  size = 'md',
  shape = 'square',
  onRemove,
  removeLabel = "Retirer l'image",
  className,
  children,
}: ThumbProps) {
  return (
    <span className={cls('thumb', size, shape === 'round' && 'round', className)}>
      {children ?? <img className={cls('thumb-img', fit === 'contain' && 'contain')} src={src} alt={alt} />}
      {onRemove && (
        <button className="thumb-remove" type="button" title={removeLabel} aria-label={removeLabel} onClick={onRemove}>
          <Icon name="close" />
        </button>
      )}
    </span>
  );
}
