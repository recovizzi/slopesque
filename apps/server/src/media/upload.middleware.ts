// What reads an upload's body (POST /api/media): the picture itself as the body (any size in pixels: the server
// compresses it, 50 MB at most: the panel reduces first), with its ticket in X-Ticket. The body is read only for a
// ticket that exists — a request without one never makes the server hold 50 MB —; it stays in memory, never written
// (openspec update-image-formats).
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { raw, type NextFunction, type Request, type Response } from 'express';
import { LIMITS } from '@slopesque/shared';
import { MediaService } from './media.service.js';

@Injectable()
export class UploadBody implements NestMiddleware {
  private readonly body = raw({ type: () => true, limit: LIMITS.maxUploadBytes });

  constructor(private readonly media: MediaService) {}

  use(req: Request, res: Response, next: NextFunction) {
    if (!this.media.hasTicket(String(req.headers['x-ticket'] ?? ''))) {
      res.status(403).json({ ok: false, error: 'Envoi expiré : réessaie.' });
      return;
    }
    this.body(req, res, next);
  }
}
