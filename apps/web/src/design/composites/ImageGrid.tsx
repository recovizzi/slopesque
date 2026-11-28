// A grid of pictures to pick one from (`.sticker-grid`, each a `.sticker-item` button): the room's stickers, in the
// chat's sticker panel and under a Poll's choice. Props: `items` ({ id, src, w, h }), `alt` (each picture's), `title`
// (each button's), `onPick(item)`, `itemProps(item)` (the e2e's `data-*` on each button), `onRemove(item)` (a round ✕
// on a picture's corner while it is hovered or focused, `.sticker-del`) with `removeLabel` and `removeTitle`,
// `className` (placement). CSS custom properties: none. Historical classes, kept: `.sticker-grid`, `.sticker-item`,
// `.sticker-del`. Sheet: image-grid.css.
import { cls } from '../cls';
import { Icon } from '../primitives/Icon';
import { Pressable } from '../primitives/Pressable';

export interface ImageGridItem {
  id: string;
  src: string;
  w?: number;
  h?: number;
}
export interface ImageGridProps<T extends ImageGridItem> {
  items: T[];
  alt: string;
  title: string;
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
  onPick,
  itemProps,
  onRemove,
  removeLabel = 'Retirer',
  removeTitle,
  className,
}: ImageGridProps<T>) {
  return (
    <ul className={cls('sticker-grid', className)}>
      {items.map(item => (
        <li key={item.id}>
          <Pressable className="sticker-item" {...itemProps?.(item)} title={title} onClick={() => onPick(item)}>
            <img src={item.src} width={item.w} height={item.h} alt={alt} />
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
