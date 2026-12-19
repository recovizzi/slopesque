// @vitest-environment happy-dom
// Reading a sound file (a fake offline context: happy-dom has no Web Audio) and the worker's protocol (a fake worker):
// refusals with their sentence, the kind guessed, the size estimated, progress, cancel, failure.
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  decodeSound,
  EMPTY,
  encodeSound,
  estimateBytes,
  guessKind,
  SoundRefused,
  TOO_LONG,
  UNREADABLE,
  type EncodeReply,
  type EncodeRequest,
} from './encode';

afterEach(() => vi.unstubAllGlobals());

function fakeContext(result: { length: number; duration: number; channels: number } | 'fail') {
  const made: unknown[] = [];
  class Offline {
    constructor(...args: unknown[]) {
      made.push(args);
    }
    decodeAudioData(): Promise<Partial<AudioBuffer>> {
      if (result === 'fail') return Promise.reject(new DOMException('Unable to decode', 'EncodingError'));
      return Promise.resolve({
        length: result.length,
        duration: result.duration,
        numberOfChannels: result.channels,
        getChannelData: (i: number) => Float32Array.of(i, i),
      });
    }
  }
  vi.stubGlobal('OfflineAudioContext', Offline);
  return made;
}

describe('reading a sound file', () => {
  const file = new Blob([Uint8Array.of(1, 2, 3)]);
  test('read at 44.1 kHz, two channels at most', async () => {
    const made = fakeContext({ length: 2, duration: 30, channels: 6 });
    const s = await decodeSound(file);
    expect(made).toEqual([[1, 1, 44_100]]);
    expect(s.durationS).toBe(30);
    expect(s.channels).toEqual([Float32Array.of(0, 0), Float32Array.of(1, 1)]);
  });
  test('a file the browser can’t decode: refused with a sentence that says why', async () => {
    fakeContext('fail');
    const e = await decodeSound(file).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(SoundRefused);
    expect((e as SoundRefused).message).toBe(UNREADABLE);
  });
  test('silent, too long, no Web Audio: refused', async () => {
    fakeContext({ length: 0, duration: 0, channels: 1 });
    await expect(decodeSound(file)).rejects.toThrow(EMPTY);
    fakeContext({ length: 10, duration: 16 * 60, channels: 1 });
    await expect(decodeSound(file)).rejects.toThrow(TOO_LONG);
    vi.stubGlobal('OfflineAudioContext', undefined);
    await expect(decodeSound(file)).rejects.toThrow(UNREADABLE);
  });
  test('the kind offered by the duration, the size estimated', () => {
    expect(guessKind(120)).toBe('ambiance');
    expect(guessKind(20)).toBe('effect');
    expect(estimateBytes(120, 'normal')).toBe(1_440_000);
    expect(estimateBytes(60, 'light')).toBe(480_000);
  });
});

interface Answering {
  reply(m: EncodeReply): void;
  onerror: ((e: ErrorEvent) => void) | null;
}

/** A worker answering what the test says (`refused`: the message is not sent); the messages and transfers it got. */
function fakeWorker(answer: (w: Answering, r: EncodeRequest) => void, refused = false) {
  const made: FakeWorker[] = [];
  class FakeWorker {
    onmessage: ((e: MessageEvent<EncodeReply>) => void) | null = null;
    onerror: ((e: ErrorEvent) => void) | null = null;
    terminated = false;
    sent: { request: EncodeRequest; transfer: Transferable[] }[] = [];
    constructor(
      readonly url: URL,
      readonly options: WorkerOptions,
    ) {
      made.push(this);
    }
    postMessage(request: EncodeRequest, transfer: Transferable[]) {
      if (refused) throw new DOMException('not cloneable', 'DataCloneError');
      this.sent.push({ request, transfer });
      queueMicrotask(() => answer(this, request));
    }
    reply(m: EncodeReply) {
      this.onmessage?.(new MessageEvent('message', { data: m }));
    }
    terminate() {
      this.terminated = true;
    }
  }
  vi.stubGlobal('Worker', FakeWorker);
  return made;
}

describe('compressing in the worker', () => {
  const sound = () => ({ durationS: 1, channels: [Float32Array.of(0.1, 0.2)] });
  test('a module worker of its own file; progress, then the MP3; the worker ended', async () => {
    const workers = fakeWorker(w => {
      w.reply({ type: 'progress', done: 0.5 });
      w.reply({ type: 'done', mp3: Uint8Array.of(0xff, 0xfb) });
    });
    const seen: number[] = [];
    const s = sound();
    const mp3 = await encodeSound(s, 'light', { onProgress: d => seen.push(d) });
    expect(mp3).toEqual(Uint8Array.of(0xff, 0xfb));
    expect(seen).toEqual([0.5]);
    const [w] = workers;
    expect(w?.url.pathname).toMatch(/encode\.worker\.ts$/);
    expect(w?.options).toEqual({ type: 'module' });
    expect(w?.sent[0]?.request.quality).toBe('light');
    expect(w?.sent[0]?.transfer).toEqual([s.channels[0]?.buffer]);
    expect(w?.terminated).toBe(true);
  });
  test('cancelled: the worker stops at once', async () => {
    const workers = fakeWorker(() => undefined);
    const stop = new AbortController();
    const done = encodeSound(sound(), 'normal', { signal: stop.signal });
    stop.abort(new Error('annulé'));
    await expect(done).rejects.toThrow('annulé');
    expect(workers[0]?.terminated).toBe(true);
    await expect(encodeSound(sound(), 'normal', { signal: stop.signal })).rejects.toThrow('annulé');
    expect(workers).toHaveLength(1);
  });
  test('the sound is consumed by a call: a second call fails clearly, a call refused before the transfer leaves it usable', async () => {
    const workers = fakeWorker(w => w.reply({ type: 'done', mp3: Uint8Array.of(1) }));
    const stop = new AbortController();
    stop.abort(new Error('annulé'));
    const s = sound();
    await expect(encodeSound(s, 'normal', { signal: stop.signal })).rejects.toThrow('annulé');
    expect(workers).toHaveLength(0);
    await encodeSound(s, 'normal');
    await expect(encodeSound(s, 'normal')).rejects.toThrow(/already consumed/);
    expect(workers).toHaveLength(1);
  });
  test('a message the worker cannot be sent: refused, the worker ended, the sound still usable', async () => {
    const workers = fakeWorker(() => undefined, true);
    const s = sound();
    await expect(encodeSound(s, 'normal')).rejects.toThrow('not cloneable');
    expect(workers[0]?.terminated).toBe(true);
    fakeWorker(w => w.reply({ type: 'done', mp3: Uint8Array.of(1) }));
    await expect(encodeSound(s, 'normal')).resolves.toEqual(Uint8Array.of(1));
  });
  test('the encoder failing: a clear error', async () => {
    fakeWorker(w => w.reply({ type: 'error', message: 'oom' }));
    await expect(encodeSound(sound(), 'normal')).rejects.toThrow('La compression du son a échoué : oom');
    fakeWorker(w => w.onerror?.(new ErrorEvent('error', { message: 'wasm' })));
    await expect(encodeSound(sound(), 'normal')).rejects.toThrow('échoué : wasm');
  });
});
