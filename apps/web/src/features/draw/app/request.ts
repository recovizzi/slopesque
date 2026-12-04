// Opening Dessin with a picture (openspec add-draw-app, « API des applications », design decision 10): the viewer's
// pencil and Texte riche's « Modifier dans Dessin » (M3) send this request through the apps' one mechanism; Dessin
// takes it (useAppRequest) and opens its creation window with the picture, at the angle it was viewed. Its `back`, the
// return path (« Répondre à Léa avec ce dessin »), stays with the project it makes while Dessin is open: the export
// window puts it first.
import { openApp, type ReturnPath } from '../../apps/open';

export const APP = 'draw';
export interface DrawRequest {
  image: Blob;
  /** The angle it was viewed at (degrees: a multiple of 90, or free). */
  rotation: number;
  /** The project's name (else « Sans titre »). */
  name: string | null;
  back: ReturnPath | null;
}
declare module '../../apps/open' {
  interface AppRequests {
    draw: DrawRequest;
  }
}

/** Dessin opened, or shown, on a new project from `request.image`. Called from a click. */
export const openInDraw = (request: DrawRequest) => openApp(APP, request);
