// The fingerprints of the render cache (spec T-150): a drawing's content (SHA-256 of its canonical JSON — its pictures
// are named by their own fingerprint, so a changed picture is a changed drawing), and a rendered picture's key (the
// content, the book's imported fonts, the render's version and the spec: box, side, encoding). A page whose key did
// not change is never rendered again.
import { canonicalJson, sha256Hex } from '../page/build-hash.js';
import type { DrawDocument } from '../draw-seam.js';
import type { Book } from '../schema/book.js';
import type { RenderSpec } from './targets.js';

/** Bumped when the same drawing would render otherwise (the renderer changed): every picture is made again. */
export const RENDER_VERSION = 1;

/** A drawing's content fingerprint (a page's `contentHash`). */
export const drawingHash = (doc: DrawDocument): Promise<string> => sha256Hex(canonicalJson(doc));

/** The key of a drawing's picture for `spec`, in a book with these imported fonts. */
export const renderKey = (contentHash: string, spec: RenderSpec, fonts: Book['customFonts'] = []): Promise<string> =>
  sha256Hex(`${RENDER_VERSION}\n${contentHash}\n${canonicalJson(spec)}\n${canonicalJson(fonts)}`);
