// A picture thumbnail, with the app's one way to remove a picture: the round button in its corner (`onRemove`).
// Props: `src`, `alt` (empty by default: decorative), `fit` (`cover`, or `contain` for a sticker), `size` (`sm` 32 px,
// `md` 40 px, `lg` 64 px), `shape` (`square`, `round`), `onRemove` (shows the button), `removeLabel` (its accessible
// label and title, « Retirer l'image » by default), `className`. CSS custom properties: `--thumb-size`. The picture
// is not draggable: dropped back on its own drop zone, it would be sent again.
// Sheet: thumb.css.
import { cls } from '../cls';
import { Icon } from './Icon';

export interface ThumbProps {
  src: string;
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
}: ThumbProps) {
  return (
    <span className={cls('thumb', size, shape === 'round' && 'round', className)}>
      <img className={cls('thumb-img', fit === 'contain' && 'contain')} src={src} alt={alt} draggable={false} />
      {onRemove && (
        <button className="thumb-remove" type="button" title={removeLabel} aria-label={removeLabel} onClick={onRemove}>
          <Icon name="close" />
        </button>
      )}
    </span>
  );
}
