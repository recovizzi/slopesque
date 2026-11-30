// A picture in a message (openspec: chat-activity, data-retention): gone (a chat image after a week, a sticker removed
// from the room's library), or the picture at its size known before it loads (no jump); a GIF, loaded once from its
// provider and kept on this device (lib/gif-cache.ts), has its badge and a star for my favourites.
import { useEffect, useState } from 'react';
import type { GifRef, MediaView } from '@slopesque/shared';
import { cls, cssVars, Icon, Pressable } from '../../../design';
import { localGif } from '../../../lib/gif-cache';

const ALT = { sticker: 'Sticker', image: 'Image', gif: 'GIF' };

interface MediaBoxProps {
  m: MediaView;
  favorite: boolean;
  onStar: (g: GifRef) => void;
  /** An image or a GIF opens the image viewer (openspec: add-image-viewer); a sticker doesn't. */
  onOpen: () => void;
}

export function MediaBox({ m, favorite, onStar, onOpen }: MediaBoxProps) {
  const [kept, setKept] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    if (m.kind === 'gif' && m.src)
      void localGif(m.src).then(u => {
        if (on) setKept(u);
      });
    return () => {
      on = false;
    };
  }, [m.kind, m.src]);

  if (!m.src)
    return (
      <span className="msg-expired">
        <Icon name="imageOff" />
        <span>
          {m.kind === 'sticker' ? 'Sticker plus disponible' : 'Image plus disponible'}
          <small>
            {m.kind === 'sticker'
              ? 'Il a été retiré de la bibliothèque du salon.'
              : 'Les images du chat sont gardées une semaine.'}
          </small>
        </span>
      </span>
    );
  const style = cssVars({ w: m.w, h: m.h });
  const picture = (
    <img
      className={`msg-${m.kind}`}
      src={kept ?? m.src}
      width={m.w}
      height={m.h}
      style={style}
      alt={ALT[m.kind]}
      loading="lazy"
      draggable={false}
    />
  );
  // the picture is a button that opens it big (focusable: Entrée opens it too); a sticker is only a picture
  const img =
    m.kind === 'sticker' ? (
      picture
    ) : (
      <Pressable
        className="msg-open"
        aria-label={m.kind === 'gif' ? 'Ouvrir le GIF en grand' : "Ouvrir l'image en grand"}
        onClick={onOpen}
      >
        {picture}
      </Pressable>
    );
  const gif = m.kind === 'gif' ? m.gif : null;
  if (!gif) return img;
  return (
    <span className="msg-gif-box" style={style}>
      {img}
      <span className="gif-badge" aria-hidden="true">
        GIF
      </span>
      <Pressable
        className={cls('gif-fav msg-gif-fav', favorite && 'on')}
        onClick={() => onStar(gif)}
        title={favorite ? 'Retirer de mes GIF favoris' : 'Ajouter à mes GIF favoris'}
        aria-pressed={favorite}
      >
        <Icon name="star" />
      </Pressable>
    </span>
  );
}
