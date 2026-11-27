import { Module } from '@nestjs/common';
import { AdminLog } from './admin-log.service.js';

/** The admin_log writer (Postgres comes from the global DbModule): imported by what writes the log. */
@Module({ providers: [AdminLog], exports: [AdminLog] })
export class AdminLogModule {}
