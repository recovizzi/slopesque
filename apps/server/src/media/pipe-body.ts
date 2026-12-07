import { Logger } from '@nestjs/common';
import { pipeline } from 'node:stream/promises';

const log = new Logger('Media');

/** A stored file sent as the answer. A stream that fails midway (the storage drops, the client leaves) closes the
 * answer and is logged: it never goes unhandled. */
export async function pipeBody(body: NodeJS.ReadableStream, res: NodeJS.WritableStream): Promise<void> {
  try {
    await pipeline(body, res);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ERR_STREAM_PREMATURE_CLOSE')
      log.warn(`stored file not sent: ${error instanceof Error ? error.message : String(error)}`);
  }
}
