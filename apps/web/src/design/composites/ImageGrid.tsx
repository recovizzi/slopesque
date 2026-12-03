// A grid of pictures to pick one from (`.sticker-grid`, each a `.sticker-item` button): the room's stickers, in the
// chat's sticker panel and under a Poll's choice, and the room's library in the Stickers et emoji app. Props: `items`
// ({ id, src, w, h, animated }: an animated one has the « GIF » badge, `.image-grid-badge`), `alt` and `title` (each
// picture's and each button's: a text, or one per item), `caption(item)` (a line under the picture: an emoji's name,
// `.image-grid-caption`), `onPick(item)`, `itemProps(item)` (the e2e's `data-*` on each button), `onRemove(item)` (a
// round ✕ on a picture's corner while it is hovered or focused, `.sticker-del`) with `removeLabel` and `removeTitle`,
// `className` (placement). CSS custom properties, on the user's own class: --grid-min (a tile's least width, 60px),
// --grid-pic (a picture's largest side in its tile, the whole tile). Historical classes, kept: `.sticker-grid`,
// `.sticker-item`, `.sticker-del`. Sheet: image-grid.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Icon } from '../primitives/Icon';
import { Pressable } from '../primitives/Pressable';

export interface ImageGridItem {
  id: string;
  src: string;
  w?: number;
  h?: number;
  /** A GIF or an animated WebP: the « GIF » badge. */
  animated?: boolean;
}
export interface ImageGridProps<T extends ImageGridItem> {
  items: T[];
  alt: string | ((item: T) => string);
  title: string | ((item: T) => string);
  caption?: (item: T) => ReactNode;
  onPick: (item: T) => void;
  itemProps?: (item: T) => Record<`data-${string}`, string | number>;
  onRemove?: (item: T) => void;
  removeLabel?: string;
  removeTitle?: string;
  className?: string;
}

export function ImageGrid<T extends ImageGridItem>({
  items,
  alt,
  title,
  caption,
  onPick,
  itemProps,
  onRemove,
  removeLabel = 'Retirer',
  removeTitle,
  className,
}: ImageGridProps<T>) {
  const text = (v: string | ((item: T) => string), item: T) => (typeof v === 'string' ? v : v(item));
  return (
    <ul className={cls('sticker-grid', caption && 'has-caption', className)}>
      {items.map(item => (
        <li key={item.id}>
          <Pressable
            className="sticker-item"
            {...itemProps?.(item)}
            title={text(title, item)}
            onClick={() => onPick(item)}
          >
            <img src={item.src} width={item.w} height={item.h} alt={text(alt, item)} />
            {caption && <span className="image-grid-caption">{caption(item)}</span>}
            {item.animated && (
              <span className="image-grid-badge" aria-label="animé">
                GIF
              </span>
            )}
          </Pressable>
          {onRemove && (
            <Pressable
              className="sticker-del"
              title={removeTitle ?? removeLabel}
              aria-label={removeLabel}
              onClick={() => onRemove(item)}
            >
              <Icon name="close" />
            </Pressable>
          )}
        </li>
      ))}
    </ul>
  );
}
