// The upload's HTTP routes (T-184): their body read beforehand as bytes (upload-body.ts), their ticket in X-Ticket.
// Each answers as an intent does: `{ ok: true, value }`, or `{ ok: false, error }` with the text the panel shows.
import { Body, Controller, Headers, HttpCode, Param, Post, Put } from '@nestjs/common';
import type { BookCommitResult, BookFileResult, BookManifestResult } from '@slopesque/shared';
import { BOOK_ERRORS } from '@slopesque/shared';
import { UserError } from '../errors.js';
import { BooksStorageDown } from './book-files.js';
import { BookUploads } from './book-uploads.js';

const answer = async <T>(run: () => Promise<T>) => {
  try {
    return { ok: true as const, value: await run() };
  } catch (e) {
    if (e instanceof UserError) return { ok: false as const, error: e.message };
    if (e instanceof BooksStorageDown) return { ok: false as const, error: BOOK_ERRORS.unavailable };
    throw e;
  }
};
const bytes = (b: unknown) => (Buffer.isBuffer(b) ? b : Buffer.alloc(0));

@Controller('api/books/upload')
export class BookUploadController {
  constructor(private readonly uploads: BookUploads) {}

  @Put('manifest')
  @HttpCode(200)
  manifest(@Headers('x-ticket') ticket: string, @Body() body: unknown): Promise<BookManifestResult> {
    return answer(() => this.uploads.manifest(ticket, bytes(body)));
  }

  @Put('files/:sha256')
  @HttpCode(200)
  file(
    @Headers('x-ticket') ticket: string,
    @Param('sha256') sha: string,
    @Body() body: unknown,
  ): Promise<BookFileResult> {
    return answer(() => this.uploads.file(ticket, sha, bytes(body)));
  }

  @Post('commit')
  @HttpCode(200)
  commit(@Headers('x-ticket') ticket: string): Promise<BookCommitResult> {
    return answer(() => this.uploads.commit(ticket));
  }
}
