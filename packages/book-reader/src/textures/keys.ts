// The names of a book's textures, shared by its sources (`book/source.ts`) and its levels of detail (`lod.ts`).

export type Level = 'low' | 'full';

/** A texture of the book: a page or a cover's surface (`p<slot>`), the spine, an endpaper. */
export type TextureKey = `p${number}` | 'spine' | 'endpaper-front' | 'endpaper-back';

export const pageKey = (slot: number): TextureKey => `p${slot}`;
