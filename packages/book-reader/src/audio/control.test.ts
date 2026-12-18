// @vitest-environment happy-dom
// The reader's sound control: the first click starts the sound, then a click mutes; the gauge on hover and on keyboard
// focus, closed a moment after the pointer left; `M`; by touch, a first tap opens the gauge, a second mutes; the icon
// follows the volume; the first gesture anywhere but on the control starts the sound.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { HOVER_MS, mountSoundControl, speakerLook, type SoundTarget } from './control.js';
import { onFirstGesture } from './gesture.js';
import type { AudioSnapshot } from './types.js';

function fakeAudio(volume = 0.6): SoundTarget & { s: AudioSnapshot } {
  const listeners = new Set<() => void>();
  const s: AudioSnapshot = {
    started: false,
    paused: false,
    volume,
    muted: false,
    ambiance: null,
    effect: null,
    waiting: [],
    audible: false,
    gains: { master: volume, duck: 1, ambiance: 0 },
    turns: 0,
    turnSound: null,
  };
  const set = (patch: Partial<AudioSnapshot>) => {
    Object.assign(s, patch);
    for (const f of listeners) f();
  };
  return {
    s,
    snapshot: () => ({ ...s }),
    start: () => set({ started: true }),
    setVolume: v => set({ volume: v }),
    setMuted: on => set({ muted: on }),
    onChange(f) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
  };
}

function mount(volume?: number) {
  const audio = fakeAudio(volume);
  const c = mountSoundControl('fr', audio, window);
  document.body.append(c.element);
  const icon = c.element.querySelector('button');
  const gauge = c.element.querySelector<HTMLElement>('.mph-gauge');
  const range = c.element.querySelector('input');
  if (!icon || !gauge || !range) throw new Error('control incomplete');
  return { audio, c, icon, gauge, range };
}

const pointer = (type: string, pointerType = 'mouse') => new PointerEvent(type, { pointerType, bubbles: true });

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('the sound control', () => {
  test('blinks until started; its first click starts the sound, the next mutes, then unmutes', () => {
    const { audio, c, icon } = mount();
    expect(c.element.dataset.state).toBe('waiting');
    expect(icon.getAttribute('aria-label')).toBe('Lancer le son');
    icon.click();
    expect(audio.s).toMatchObject({ started: true, muted: false });
    expect(c.element.dataset.state).toBe('on');
    expect(icon.getAttribute('aria-label')).toBe('Couper le son (M)');
    icon.click();
    expect(audio.s.muted).toBe(true);
    expect(c.element.dataset).toMatchObject({ state: 'muted', look: 'off' });
    expect(icon.getAttribute('aria-pressed')).toBe('true');
    icon.click();
    expect(audio.s.muted).toBe(false);
  });

  test('hovering unrolls the gauge; it closes 250 ms after the pointer left', () => {
    vi.useFakeTimers();
    const { c, gauge } = mount();
    expect(gauge.hidden).toBe(true);
    c.element.dispatchEvent(pointer('pointerenter'));
    expect(gauge.hidden).toBe(false);
    c.element.dispatchEvent(pointer('pointerleave'));
    vi.advanceTimersByTime(HOVER_MS - 1);
    expect(gauge.hidden).toBe(false);
    vi.advanceTimersByTime(1);
    expect(gauge.hidden).toBe(true);
  });

  test('the gauge sets the book’s volume (and unmutes); the icon follows', () => {
    const { audio, c, range } = mount(0.8);
    expect(range.value).toBe('80');
    expect(c.element.dataset.look).toBe('high');
    audio.start();
    audio.setMuted(true);
    range.value = '30';
    range.dispatchEvent(new Event('input'));
    expect(audio.s).toMatchObject({ volume: 0.3, muted: false });
    expect(c.element.dataset.look).toBe('low');
  });

  test('M: starts the sound first, then mutes and unmutes; Escape closes the gauge', () => {
    const { audio, c, gauge } = mount();
    const key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
    key('m');
    expect(audio.s).toMatchObject({ started: true, muted: false });
    key('M');
    expect(audio.s.muted).toBe(true);
    key('m');
    expect(audio.s.muted).toBe(false);
    c.element.dispatchEvent(pointer('pointerenter'));
    key('Escape');
    expect(gauge.hidden).toBe(true);
  });

  test('by touch: a first tap opens the gauge (and starts), a second mutes', () => {
    const { audio, icon, gauge } = mount();
    icon.dispatchEvent(pointer('pointerdown', 'touch'));
    icon.click();
    expect(gauge.hidden).toBe(false);
    expect(audio.s).toMatchObject({ started: true, muted: false });
    icon.dispatchEvent(pointer('pointerdown', 'touch'));
    icon.click();
    expect(audio.s.muted).toBe(true);
  });

  test('a press elsewhere closes the gauge; disposed, it is gone and deaf', () => {
    const { audio, c, gauge } = mount();
    c.element.dispatchEvent(pointer('pointerenter'));
    document.body.dispatchEvent(pointer('pointerdown'));
    expect(gauge.hidden).toBe(true);
    c.dispose();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    expect(audio.s.started).toBe(false);
    expect(document.querySelector('.mph-sound')).toBeNull();
  });

  test('the speaker’s look', () => {
    expect(speakerLook(0.6, true)).toBe('off');
    expect(speakerLook(0, false)).toBe('off');
    expect(speakerLook(0.49, false)).toBe('low');
    expect(speakerLook(0.5, false)).toBe('high');
  });
});

describe('the first gesture', () => {
  test('a press or a key anywhere starts the sound once; not on the control, not M', () => {
    const apart = document.createElement('div');
    const inside = document.createElement('button');
    apart.append(inside);
    document.body.append(apart);
    const start = vi.fn();
    onFirstGesture(window, apart, start);
    inside.dispatchEvent(pointer('pointerdown'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
    expect(start).not.toHaveBeenCalled();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    document.body.dispatchEvent(pointer('pointerdown'));
    expect(start).toHaveBeenCalledTimes(1);
  });
});
