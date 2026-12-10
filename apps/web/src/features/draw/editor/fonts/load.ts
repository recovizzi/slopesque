// The fonts' loader (design.md § 14: « attendues avant de peindre »): a font's files declared with FontFace and added
// to the document's fonts — only the drawing editor does it, the first time it needs the font —, loaded once. The
// engine paints a text once its font is `ready` (loaded, or failed: then the generic fallback, said in the console —
// a missing file never blocks the editor), the renderer awaits the fonts of the texts it draws, the font list loads
// them all to show each name in its font.
import type { FontKey } from '@slopesque/draw';
import { fontOf } from './families';

/** Where the faces go (the document's FontFaceSet). */
export interface FaceSet {
  add(face: FontFace): unknown;
}
export type MakeFace = (family: string, source: string, descriptors: FontFaceDescriptors) => FontFace;

export class FontLoader {
  private readonly loads = new Map<FontKey, Promise<void>>();
  private readonly settled = new Set<FontKey>();
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly faces: () => FaceSet,
    private readonly make: MakeFace,
  ) {}

  /** The font can be painted with: its files loaded (or given up on). */
  ready(key: FontKey): boolean {
    return this.settled.has(key);
  }

  /** The count of fonts ready: it changes exactly when one becomes ready, so when a measure of text may answer
   *  otherwise (measure.ts `currentMeasure`). */
  generation(): number {
    return this.settled.size;
  }

  /** Calls `listener` each time a font becomes ready; the returned function stops it. */
  onReady(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  /** Loads these fonts (each one once); resolves when all are ready, never rejects. */
  async load(keys: Iterable<FontKey>): Promise<void> {
    await Promise.all([...new Set(keys)].map(k => this.one(k)));
  }

  private one(key: FontKey): Promise<void> {
    const known = this.loads.get(key);
    if (known) return known;
    const font = fontOf(key);
    const loading = (async () => {
      try {
        await Promise.all(
          font.files.map(file => {
            const face = this.make(font.family, `url(${JSON.stringify(file.url)})`, { weight: file.weight });
            this.faces().add(face);
            return face.load();
          }),
        );
      } catch (e) {
        console.warn(`The font ${font.label} did not load: its fallback paints instead`, e);
      } finally {
        this.settled.add(key);
        for (const l of this.listeners) l();
      }
    })();
    this.loads.set(key, loading);
    return loading;
  }
}

/** The editor's fonts, in the page's document. */
export const drawFonts = new FontLoader(
  () => document.fonts,
  (family, source, descriptors) => new FontFace(family, source, descriptors),
);

export const loadFonts = (keys: Iterable<FontKey>) => drawFonts.load(keys);
export const fontReady = (key: FontKey) => drawFonts.ready(key);
export const fontsGeneration = () => drawFonts.generation();
export const onFontReady = (listener: () => void) => drawFonts.onReady(listener);
