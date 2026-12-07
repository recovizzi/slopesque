// The HEIC decoder is a WebAssembly object: it is freed whether the file decodes or not.
import { describe, expect, it, vi } from 'vitest';

const freed = vi.hoisted(() => ({ decoders: 0, images: 0, fail: true }));
vi.mock('libheif-js/wasm-bundle.js', () => ({
  default: {
    HeifDecoder: class {
      decoder = { delete: () => void freed.decoders++ };
      decode() {
        if (freed.fail) throw new Error('not a HEIC');
        return [{ is_primary: () => true, get_width: () => 0, get_height: () => 0, free: () => void freed.images++ }];
      }
    },
  },
}));

const { decode } = await import('../../src/media/decode.js');
const HEIC = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(32)]);
const options = { heic: true, animated: false, side: 100, square: false };

describe('decode of a HEIC', () => {
  it('frees the decoder when the file does not decode', async () => {
    freed.fail = true;
    await expect(decode(HEIC, options)).rejects.toThrow();
    expect(freed.decoders).toBe(1);
  });

  it('frees the pictures and the decoder when the picture is unreadable', async () => {
    freed.fail = false;
    await expect(decode(HEIC, options)).rejects.toThrow();
    expect(freed.images).toBe(1);
    expect(freed.decoders).toBe(2);
  });
});
