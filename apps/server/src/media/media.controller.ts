// POST /api/media (the file as the body, `X-Ticket` from the WebSocket), GET /media/:id (the stored picture, cached
// for good: a picture never changes under its address), GET /media/:id/full (a chat image's large version, the
// viewer's), GET /media/:id/still (an animated card's first frame, add-decks-app) and GET /media/:id/download?as=webp|png|gif (an attachment; openspec update-image-formats).
import {
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Ip,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { LIMITS, type UploadResult } from '@slopesque/shared';
import { CacheService } from '../cache/cache.service.js';
import { ENV, type Env } from '../config/config.module.js';
import { UserError } from '../errors.js';
import { clientIp } from '../realtime/client-ip.js';
import { convertDownload, DOWNLOAD_TYPES, DownloadCache, downloadAs } from './download.js';
import { pipeBody } from './pipe-body.js';
import { MediaService, type MediaRow } from './media.service.js';

@Controller()
export class MediaController {
  private readonly conversions = new DownloadCache();
  constructor(
    private readonly media: MediaService,
    private readonly cache: CacheService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Post('api/media')
  @HttpCode(200)
  async upload(@Headers('x-ticket') ticket: string | undefined, @Req() req: Request): Promise<UploadResult> {
    try {
      const row = await this.media.upload(ticket ?? '', Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0));
      return { ok: true, value: { id: row.id, url: this.media.url(row.id), w: row.width, h: row.height } };
    } catch (e) {
      if (e instanceof UserError) return { ok: false, error: e.message };
      throw e;
    }
  }

  @Get('media/:id')
  async get(@Param('id') id: string, @Res() res: Response) {
    return this.send(await this.row(id.replace(/\.webp$/, '')), false, res);
  }

  @Get('media/:id/full')
  async full(@Param('id') id: string, @Res() res: Response) {
    const row = await this.row(id);
    if (!row.fullKey) throw new NotFoundException();
    return this.send(row, true, res);
  }

  @Get('media/:id/still')
  async still(@Param('id') id: string, @Res() res: Response) {
    const row = await this.row(id);
    if (!row.stillKey) throw new NotFoundException();
    return this.send(row, 'still', res);
  }

  /** The picture as a file to keep: its large version (else its only one), as WebP, or converted to PNG or GIF. */
  @Get('media/:id/download')
  async download(
    @Param('id') id: string,
    @Query('as') as: unknown,
    @Ip() ip: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const from = clientIp(req.headers, ip, this.env.TRUST_PROXY);
    const refuse = (status: number, message: string) => {
      res.removeHeader('Content-Disposition'); // a refusal is no file
      res.status(status).type('text/plain; charset=utf-8').send(message);
    };
    if (!(await this.cache.allow(`downloads:${from}`, LIMITS.downloads.count, LIMITS.downloads.perMs)))
      return refuse(429, 'Doucement : trop de téléchargements, attends une minute.');
    try {
      const format = downloadAs(as);
      const row = await this.row(id);
      res.setHeader('Content-Disposition', `attachment; filename="slopesque-${row.id}.${format}"`);
      if (format === 'webp') return await this.send(row, true, res);
      const body = await this.conversions.get(`${row.id}:${format}`, async () => {
        let webp: Buffer;
        try {
          webp = Buffer.from(await (await this.media.stream(row, true)).transformToByteArray());
        } catch {
          throw new ServiceUnavailableException('Images indisponibles pour le moment.');
        }
        return convertDownload(webp, format);
      });
      this.headers(res, DOWNLOAD_TYPES[format]);
      res.send(body);
    } catch (e) {
      if (e instanceof UserError) return refuse(400, e.message);
      res.removeHeader('Content-Disposition');
      throw e;
    }
  }

  private async row(id: string) {
    const row = await this.media.get(id);
    if (!row) throw new NotFoundException();
    return row;
  }

  private headers(res: Response, type: string) {
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  }

  private async send(row: MediaRow, full: boolean | 'still', res: Response) {
    let body: NodeJS.ReadableStream;
    try {
      body = await this.media.stream(row, full);
    } catch {
      throw new ServiceUnavailableException('Images indisponibles pour le moment.');
    }
    this.headers(res, row.mime);
    await pipeBody(body, res);
  }
}
