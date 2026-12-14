// The fonts' loader (design.md § 14: « attendues avant de peindre »): a font's files declared with FontFace and added
// to the document's fonts — only the drawing editor does it, the first time it needs the font —, loaded once. The
// engine paints a text once its font is `ready` (loaded, or failed: then the generic fallback, said in the console —
// a missing file never blocks the editor), the renderer awaits the fonts of the texts it draws, the font list loads
// them all to show each name in its font. A font its host brings (`book:<family>`) is the host's to declare in the
// page's fonts: the loader asks the page for its faces (regular, bold, italic); declared later (a font imported
// while the editor is open), `refresh` asks again and the texts in it are painted again.
import type { TextFont } from '@slopesque/draw';
import { fontOf, fontStack, isHostFont } from './families';

/** Where the faces go (the document's FontFaceSet). */
export interface FaceSet {
  add(face: FontFace): unknown;
  /** Loads the faces declared for a CSS `font` (FontFaceSet.load). */
  load(font: string): Promise<unknown>;
}
export type MakeFace = (family: string, source: string, descriptors: FontFaceDescriptors) => FontFace;

export class FontLoader {
  private readonly loads = new Map<TextFont, Promise<void>>();
  private readonly settled = new Set<TextFont>();
  private readonly listeners = new Set<() => void>();
  private count = 0;

  constructor(
    private readonly faces: () => FaceSet,
    private readonly make: MakeFace,
  ) {}

  /** The font can be painted with: its files loaded (or given up on). */
  ready(key: TextFont): boolean {
    return this.settled.has(key);
  }

  /** The count of fonts ready: it changes exactly when one becomes ready, so when a measure of text may answer
   *  otherwise (measure.ts `currentMeasure`). */
  generation(): number {
    return this.count;
  }

  /** Calls `listener` each time a font becomes ready; the returned function stops it. */
  onReady(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  /** Loads these fonts (each one once); resolves when all are ready, never rejects. */
  async load(keys: Iterable<TextFont>): Promise<void> {
    await Promise.all([...new Set(keys)].map(k => this.one(k)));
  }

  /** Asks again for these host's fonts (their faces declared since): the texts in them are measured and painted
   *  again once they are ready. */
  async refresh(keys: Iterable<TextFont>): Promise<void> {
    const host = [...new Set(keys)].filter(isHostFont);
    for (const k of host) this.loads.delete(k);
    await this.load(host);
  }

  private one(key: TextFont): Promise<void> {
    const known = this.loads.get(key);
    if (known) return known;
    const loading = (async () => {
      try {
        await (isHostFont(key) ? this.hosts(key) : this.bundled(key));
      } catch (e) {
        console.warn(`The font ${key} did not load: its fallback paints instead`, e);
      } finally {
        this.settled.add(key);
        this.count++;
        for (const l of this.listeners) l();
      }
    })();
    this.loads.set(key, loading);
    return loading;
  }

  private bundled(key: Exclude<TextFont, `book:${string}`>) {
    const font = fontOf(key);
    return Promise.all(
      font.files.map(file => {
        const face = this.make(font.family, `url(${JSON.stringify(file.url)})`, { weight: file.weight });
        this.faces().add(face);
        return face.load();
      }),
    );
  }

  /** A host's font: the faces it declared, regular, bold and italic (none: its fallback). */
  private hosts(key: `book:${string}`) {
    const stack = fontStack(key);
    return Promise.all(['', 'bold ', 'italic '].map(s => this.faces().load(`${s}16px ${stack}`)));
  }
}

/** The editor's fonts, in the page's document. */
export const drawFonts = new FontLoader(
  () => document.fonts,
  (family, source, descriptors) => new FontFace(family, source, descriptors),
);

export const loadFonts = (keys: Iterable<TextFont>) => drawFonts.load(keys);
export const fontReady = (key: TextFont) => drawFonts.ready(key);
export const fontsGeneration = () => drawFonts.generation();
export const onFontReady = (listener: () => void) => drawFonts.onReady(listener);
