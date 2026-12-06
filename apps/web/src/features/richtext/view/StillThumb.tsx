// The chat card's thumbnail (openspec: add-richtext-app, « Document dans le chat »): a document's first picture, 76 px,
// cropped to a square; a picture that moves (a GIF, an animated image) is still there — its first image drawn on a
// canvas, the moving one hidden —, animated only in the reader.
import { useRef } from 'react';
import { cls } from '../../../design';

/** Its side, drawn at twice the size for a sharp picture. */
const SIDE = 152;

export function StillThumb({ src, moving }: { src: string; moving: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  if (!moving) return <img className="rt-thumb" src={src} alt="" loading="lazy" draggable={false} />;
  return (
    <span className={cls('rt-thumb', 'is-still')}>
      <canvas ref={canvas} width={SIDE} height={SIDE} aria-hidden="true" />
      <img
        hidden
        src={src}
        alt=""
        crossOrigin="anonymous"
        onLoad={e => {
          const img = e.currentTarget,
            g = canvas.current?.getContext('2d');
          if (!g || !img.naturalWidth) return;
          const s = Math.min(img.naturalWidth, img.naturalHeight);
          const x = (img.naturalWidth - s) / 2,
            y = (img.naturalHeight - s) / 2;
          g.drawImage(img, x, y, s, s, 0, 0, SIDE, SIDE);
        }}
      />
    </span>
  );
}
