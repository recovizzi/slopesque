// A picture thumbnail, with the app's one way to remove a picture: the round button in its corner (`onRemove`).
// Props: either `src` (the picture), `alt` (empty by default: decorative) and `fit` (`cover`, or `contain` for a
// sticker), or `children` (shown instead of a picture: a player's Avatar, for the profile photo); then `size` (`sm`
// 32 px, `md` 40 px, `lg` 64 px), `shape` (`square`, `round`), `onRemove` (shows the button), `removeLabel` (its
// accessible label and tooltip, « Retirer l'image » by default), or `onRestore` (the same button, an arrow back: what
// was taken off put back) and `restoreLabel` (« Remettre l'image » by default), `className`. CSS custom properties:
// `--thumb-size`.
// The picture is not draggable: dropped back on its own drop zone, it would be sent again.
// Sheet: thumb.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Icon } from './Icon';

interface ThumbBase {
  size?: 'sm' | 'md' | 'lg';
  shape?: 'square' | 'round';
  onRemove?: () => void;
  removeLabel?: string;
  onRestore?: () => void;
  restoreLabel?: string;
  className?: string;
}

export type ThumbProps = ThumbBase &
  (
    | { src: string; alt?: string; fit?: 'cover' | 'contain'; children?: never }
    | { children: ReactNode; src?: never; alt?: never; fit?: never }
  );

export function Thumb({
  src,
  alt = '',
  fit = 'cover',
  size = 'md',
  shape = 'square',
  onRemove,
  removeLabel = "Retirer l'image",
  onRestore,
  restoreLabel = "Remettre l'image",
  className,
  children,
}: ThumbProps) {
  return (
    <span className={cls('thumb', size, shape === 'round' && 'round', className)}>
      {children ?? (
        <img className={cls('thumb-img', fit === 'contain' && 'contain')} src={src} alt={alt} draggable={false} />
      )}
      {(onRestore ?? onRemove) && (
        <button
          className={cls('thumb-remove', onRestore && 'restore')}
          type="button"
          data-tip={onRestore ? restoreLabel : removeLabel}
          aria-label={onRestore ? restoreLabel : removeLabel}
          onClick={onRestore ?? onRemove}
        >
          <Icon name={onRestore ? 'undo' : 'close'} />
        </button>
      )}
    </span>
  );
}
