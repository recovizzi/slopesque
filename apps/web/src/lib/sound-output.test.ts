import { afterEach, describe, expect, it, vi } from 'vitest';

class FakeGain {
  gain = { value: 1 };
  connect = vi.fn();
}

class FakeContext {
  destination = {};
  createGain = () => new FakeGain();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('sound output', () => {
  it('has no context where Web Audio is missing', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const { audioContext, soundOutput } = await import('./sound-output');
    expect(audioContext()).toBeNull();
    expect(soundOutput()).toBeNull();
  });

  it('makes one context, shared by the output and its callers', async () => {
    vi.stubGlobal('AudioContext', FakeContext);
    const { audioContext, soundOutput, setOutputVolume } = await import('./sound-output');
    setOutputVolume({ volume: 50, muted: false });
    const context = audioContext();
    expect(context).toBeInstanceOf(FakeContext);
    const output = soundOutput();
    if (!(output instanceof FakeGain)) throw new Error('no output');
    expect(audioContext()).toBe(context);
    expect(output.connect).toHaveBeenCalledWith(context?.destination);
    expect(output.gain.value).toBe(0.25);
  });
});
