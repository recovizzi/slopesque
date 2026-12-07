// A stored file that fails midway never stops the server: the answer closes and the failure is logged.
import { PassThrough, Readable } from 'node:stream';
import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pipeBody } from '../../src/media/pipe-body.js';

afterEach(() => vi.restoreAllMocks());

describe('pipeBody', () => {
  it('sends the whole file', async () => {
    const out = new PassThrough();
    const got: Buffer[] = [];
    out.on('data', c => got.push(c));
    await pipeBody(Readable.from([Buffer.from('ab'), Buffer.from('cd')]), out);
    expect(Buffer.concat(got).toString()).toBe('abcd');
    expect(out.writableEnded).toBe(true);
  });

  it('closes the answer, logs, and does not throw when the source errors midway', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const out = new PassThrough();
    out.resume();
    const source = new Readable({
      read() {
        this.push('partial');
        this.destroy(new Error('connection reset'));
      },
    });
    await expect(pipeBody(source, out)).resolves.toBeUndefined();
    expect(out.destroyed).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('connection reset'));
  });

  it('does not log a client that left', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const out = new PassThrough();
    const source = new PassThrough();
    source.write('data');
    const done = pipeBody(source, out);
    out.destroy();
    await done;
    expect(warn).not.toHaveBeenCalled();
  });
});
