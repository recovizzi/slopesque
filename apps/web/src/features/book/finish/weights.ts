// What each output of the open book weighs (spec F-137, F-143, T-173), estimated from its pages and sounds as they are
// now (packages/book render/estimate.ts): the outputs' list and each output say it before anything is made.
import { outputWeights, type OutputWeights, type Presentation } from '@slopesque/book';
import { READER_BYTES } from '../export';
import { useStudio } from '../studio/session/state';

/** The weights of the outputs with the textures at `quality` (the book's own by default). */
export type Weigh = (quality?: Presentation['textureQuality']) => OutputWeights;

export function useWeigh(): Weigh {
  const book = useStudio(s => s.book);
  return quality => outputWeights(book, { readerBytes: READER_BYTES, ...(quality && { quality }) });
}
