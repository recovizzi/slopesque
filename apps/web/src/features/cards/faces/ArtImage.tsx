// A player's picture on a card (a trump's, a back's: Paquets de cartes), over its area as the card clips it. An
// animation is drawn twice: its first frame still under it (`art-still`), the animation above (`art-move`), which
// faces.css shows only where the eye is (a back everywhere, a trump on the trick or hovered in the hand, the app) and
// never under « réduire les animations ».
import type { CardPicture } from '@slopesque/shared';

export function ArtImage({ art, x, y, w, h }: { art: CardPicture; x: number; y: number; w: number; h: number }) {
  const at = { x, y, width: w, height: h, preserveAspectRatio: 'xMidYMid slice' };
  return art.still ? (
    <>
      <image className="art-still" href={art.still} {...at} />
      <image className="art-move" href={art.src} {...at} />
    </>
  ) : (
    <image href={art.src} {...at} />
  );
}
