// The star that keeps a GIF in the favourites (the GIF window's, and a GIF message's): lit when it is one.
import { cls, Icon, Pressable } from '../../../design';

export function GifStar({
  favorite,
  title,
  className,
  onClick,
}: {
  favorite: boolean;
  title: string;
  className?: string;
  onClick: () => void;
}) {
  return (
    <Pressable
      className={cls('gif-fav', className, favorite && 'on')}
      title={title}
      aria-pressed={favorite}
      onClick={onClick}
    >
      <Icon name="star" />
    </Pressable>
  );
}
