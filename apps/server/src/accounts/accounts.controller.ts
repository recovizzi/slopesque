// POST /api/account/check: does an account have this code? Used before any connection (first launch: « J'ai déjà un
// code », « Choisir mon code ») and before switching account. Limited per IP like unknown codes.
import { Body, Controller, HttpCode, Inject, Ip, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { intents, type Ack, type IntentResults } from '@slopesque/shared';
import { ENV, type Env } from '../config/config.module.js';
import { clientIp } from '../realtime/client-ip.js';
import { answer } from '../realtime/http-answer.js';
import { AccountsService } from './accounts.service.js';

@Controller('api/account')
export class AccountsController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly accounts: AccountsService,
  ) {}

  @Post('check')
  @HttpCode(200)
  async check(
    @Body() body: unknown,
    @Ip() ip: string,
    @Req() req: Request,
  ): Promise<Ack<IntentResults['account:check']>> {
    const from = clientIp(req.headers, ip, this.env.TRUST_PROXY);
    return answer(intents['account:check'], body, v => this.accounts.find(v.code, from, v.resume));
  }
}
