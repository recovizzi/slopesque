import { createHash } from 'node:crypto';

/** The SHA-256 of some bytes (or a text), as lowercase hexadecimal. */
export const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');
