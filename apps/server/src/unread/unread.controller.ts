// POST /api/unread: the extension icon's badge, asked by the service worker while the panel is closed (openspec
// add-unread-badge, « Bulle de l'icône »). The code travels in the body, as for /api/account/check: never in the
// address, never logged.
import { Body, Controller, HttpCode, Inject, Ip, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { unreadQuerySchema, type UnreadResult } from '@slopesque/shared';
import { ENV, type Env } from '../config/config.module.js';
import { clientIp } from '../realtime/client-ip.js';
import { answer } from '../realtime/http-answer.js';
import { UnreadService } from './unread.service.js';

@Controller('api/unread')
export class UnreadController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly unread: UnreadService,
  ) {}

  @Post()
  @HttpCode(200)
  async count(@Body() body: unknown, @Ip() ip: string, @Req() req: Request): Promise<UnreadResult> {
    const from = clientIp(req.headers, ip, this.env.TRUST_PROXY);
    return answer(unreadQuerySchema, body, q => this.unread.count(q, from));
  }
}
