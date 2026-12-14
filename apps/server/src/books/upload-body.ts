// What reads a book upload's body (PUT /api/books/upload/manifest, PUT …/files/:sha256, POST …/commit), mounted on
// the Express application before Nest's own parsers (a manifest sent as JSON is read whole, as bytes): the body is
// read only for a ticket that exists — a request without one never makes the server hold 10 MB —, within the limit of
// its route (2 MB a manifest, 10 MB a file; under Caddy's 40 MB), in memory, never written.
import { raw, type NextFunction, type Request, type Response } from 'express';
import { BOOK_ERRORS, BOOK_UPLOAD } from '@slopesque/shared';
import type { BookUploads } from './book-uploads.js';

export const UPLOAD_PATH = '/api/books/upload/';

const parsers = {
  manifest: raw({ type: () => true, limit: BOOK_UPLOAD.manifestBytes }),
  file: raw({ type: () => true, limit: BOOK_UPLOAD.fileBytes }),
};

export function bookUploadBody(uploads: BookUploads) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith(UPLOAD_PATH) || req.method === 'OPTIONS') return next();
    if (!uploads.hasTicket(String(req.headers['x-ticket'] ?? ''))) {
      res.status(403).json({ ok: false, error: BOOK_ERRORS.ticket });
      return;
    }
    const parse = req.path.startsWith(`${UPLOAD_PATH}files/`) ? parsers.file : parsers.manifest;
    parse(req, res, (e?: unknown) => {
      if (!e) return next();
      const status = (e as { status?: number }).status ?? 400;
      res
        .status(status)
        .json({ ok: false, error: status === 413 ? 'Fichier trop gros.' : 'Envoi illisible : réessaie.' });
    });
  };
}
