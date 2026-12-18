// What a book is rendered to (spec § 8 « Pipeline »): each target's box and encoding (targets.ts), the paper under a
// render (paper.ts), the outputs' weights before they are made (estimate.ts), the render cache's fingerprints
// (render-key.ts), the pages' words (text.ts).
export {
  endpaperRenderSpec,
  LOW_SIDE,
  pageRenderSpec,
  wholeRenderSpec,
  type RenderSpec,
  type RenderTarget,
  type RenderType,
} from './targets.js';
export { onPaper } from './paper.js';
export { HEAVY_FILE_BYTES, outputWeights, pictureSize, type OutputWeights } from './estimate.js';
export { drawingHash, renderKey } from './render-key.js';
export { pagesText, type PageText } from './text.js';
