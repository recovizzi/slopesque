// A media of a Texte riche document rendered by React (openspec: add-richtext-app, « Médias »): its picture at its
// size and alignment (a sticker 96 or 160 px; never past its own width), a GIF's badge, its caption; gone, « Image
// plus disponible »; a click opens the image viewer (not a sticker). In a table's cell, small (doc.css).
import type { DocMediaAttrs, DocPicture } from '@slopesque/shared';
import { Badge, cls, cssVars, Icon, Pressable, RichText } from '../../../design';
import { goneLabel, MEDIA_NAME, stickerPx } from '../model';
import type { DocContext } from './DocInline';

export type Pictures = Record<string, DocPicture | null>;

/** A media's picture: a GIF by its link, an image or a sticker by the message's pictures (null: gone). */
export function pictureOf(a: DocMediaAttrs, pictures: Pictures) {
  if (a.kind === 'gif') return a.gif ? { src: a.gif.url, w: a.gif.w, h: a.gif.h } : null;
  const p = a.ref ? pictures[a.ref] : null;
  return p ? { src: p.src, w: p.w, h: p.h } : null;
}

/** A media's frame: its width (a third, two thirds, the whole; a sticker 96 or 160 px; never past its own width). */
export const frameVars = (a: DocMediaAttrs, w: number, h: number) =>
  cssVars({
    'rt-w': a.kind === 'sticker' ? `${stickerPx(a.size)}px` : w ? `${w}px` : null,
    'rt-ratio': w && h ? `${w} / ${h}` : null,
  });

export function Figure({
  a,
  index,
  pictures,
  c,
}: {
  a: DocMediaAttrs;
  index: number;
  pictures: Pictures;
  c: DocContext;
}) {
  const pic = pictureOf(a, pictures);
  const name = MEDIA_NAME[a.kind];
  const img = pic && <img src={pic.src} alt={a.caption ?? name} loading="lazy" draggable={false} />;
  return (
    <figure className={cls('rt-media', `is-${a.kind}`, `size-${a.size}`, `align-${a.align}`)}>
      <div className="rt-media-frame" style={frameVars(a, pic?.w ?? 0, pic?.h ?? 0)}>
        {!pic ? (
          <span className="rt-media-gone">
            <Icon name="imageOff" />
            {goneLabel(a.kind)}
          </span>
        ) : c.onPicture && a.kind !== 'sticker' ? (
          <Pressable
            className="rt-media-box"
            aria-label={`Agrandir : ${a.caption ?? name}`}
            onClick={() => c.onPicture!(index)}
          >
            {img}
          </Pressable>
        ) : (
          <span className="rt-media-box">{img}</span>
        )}
        {pic && a.kind === 'gif' && (
          <Badge tone="neutral" size="xs" className="rt-gif-badge">
            GIF
          </Badge>
        )}
        {a.caption && (
          <figcaption className="rt-caption">
            <RichText text={a.caption} custom={c.custom} onLink={c.onLink} />
          </figcaption>
        )}
      </div>
    </figure>
  );
}
