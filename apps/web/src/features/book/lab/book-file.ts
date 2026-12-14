// A book opened by the lab from a file (F-105): an exported book (the single `.html` file: its manifest is in the
// page) or a manifest (`.json`). A project `.mph` needs the studio's storage and page rendering (features/book/storage,
// raster): until they are there, the lab says so.
import { readManifest, type EngineBook } from '@slopesque/book-reader';

const MANIFEST = /<script[^>]*id="mph-manifest"[^>]*>([\s\S]*?)<\/script>/;

export type Opened = { ok: true; book: EngineBook } | { ok: false; why: string };

export async function openBookFile(file: File): Promise<Opened> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.mph'))
    return { ok: false, why: 'Un projet .mph s’ouvre quand l’atelier (stockage et rendu des pages) est là.' };
  try {
    const text = await file.text();
    const json = name.endsWith('.html') ? MANIFEST.exec(text)?.[1] : text;
    if (!json) return { ok: false, why: 'Aucun manifeste dans ce fichier.' };
    return { ok: true, book: readManifest(JSON.parse(json), null) };
  } catch (e) {
    return { ok: false, why: e instanceof Error ? e.message : String(e) };
  }
}
