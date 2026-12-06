// A picture drawn by an object of the canvas (an animated layer's cell, a composition): drawn only when it has pixels.
// A picture a cache lets go is never emptied (an object may still draw it: the garbage collector takes it once no
// object holds it); this guard keeps one empty picture — whatever its cause — from breaking the whole canvas (a
// render that throws leaves Fabric's context transformed, every next frame drawn shifted over the last).
export function drawPicture(
  ctx: Pick<CanvasRenderingContext2D, 'drawImage'>,
  picture: CanvasImageSource,
  w: number,
  h: number,
) {
  if (empty(picture)) return;
  ctx.drawImage(picture, -w / 2, -h / 2, w, h);
}

/** A picture of no pixels (a canvas or bitmap of width or height 0; a closed ImageBitmap). */
export function empty(picture: CanvasImageSource): boolean {
  if (!('width' in picture) || typeof picture.width !== 'number') return false;
  const height = 'height' in picture && typeof picture.height === 'number' ? picture.height : 1;
  return picture.width === 0 || height === 0;
}
