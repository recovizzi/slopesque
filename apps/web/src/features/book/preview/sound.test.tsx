// @vitest-environment happy-dom
// The preview's sound (F-176, F-177, F-178b, F-178c; TS-SON-*): attached to the engine when the preview opens — the
// panel's output, no resuming by itself —, started at once, its control in the bar, its source in the header's player
// while it plays, said « Aperçu · ambiance … »; all of it gone when the preview closes; a book without sounds has none.
// The engine's module is a stand-in (the real audio is tried by @slopesque/book-reader's tests and the e2e suite).
import { createBook, newUlid, type Book } from '@slopesque/book';
import { mountSoundControl } from '@slopesque/book-reader';
import { render } from '@testing-library/react';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetApps, useApps } from '../../apps/testing';
import { useSound } from '../../sound/store';
import { PreviewSound, previewSound, type PreviewAudio, type SoundEngine, type SoundReader } from './Sound';

const FOREST = 'f'.repeat(64);
const S1 = newUlid(0);

function sounding(): Book {
  const { book } = createBook({ title: 'Pipo', author: 'Léa', shape: 'square', interiorPages: 4 });
  const forest = {
    id: S1,
    name: 'Forêt',
    kind: 'ambiance' as const,
    assetId: FOREST,
    durationS: 4,
    bytes: 4000,
    quality: 'normal' as const,
    volume: 1,
  };
  const cue = { pageId: book.pages[1].id, ambianceSoundId: S1, silence: false, effectSoundId: null };
  return { ...book, sound: { ...book.sound, sounds: [forest], cues: [cue] } };
}

function fakeAudio() {
  const state = { started: false, paused: false, audible: false, volume: 0.8, muted: false };
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach(f => f());
  const audio: PreviewAudio & { disposed: boolean } = {
    disposed: false,
    snapshot: () => ({
      ...state,
      ambiance: state.audible ? S1 : null,
      effect: null,
      waiting: [],
      gains: { master: 1, duck: 1, ambiance: 1 },
      turns: 0,
      turnSound: null,
    }),
    start: () => {
      state.started = state.audible = true;
      changed();
    },
    play: () => ((state.paused = false), changed()),
    pause: () => ((state.paused = true), changed()),
    setVolume: v => void (state.volume = v),
    setMuted: on => void (state.muted = on),
    onChange: f => (listeners.add(f), () => void listeners.delete(f)),
    dispose: () => void (audio.disposed = true),
  };
  return audio;
}

const engine: SoundEngine = { on: () => () => {}, arrived: true, place: () => [1, 2] };

function fakeReader() {
  const made: ReturnType<typeof fakeAudio>[] = [];
  const options: unknown[] = [];
  const reader: SoundReader = {
    attachAudio: (_e, o) => {
      options.push(o);
      const a = fakeAudio();
      made.push(a);
      return a;
    },
    mountSoundControl,
  };
  return { reader, made, options };
}

const bytes = vi.fn(async () => new ArrayBuffer(4));

beforeEach(() => {
  resetApps('http://s|sound');
  useApps.setState({ active: 'book' });
  useSound.setState({ sources: [] });
});

describe('the preview’s sound', () => {
  it('the book’s sounds as the reader reads them; none without sounds', () => {
    const book = sounding();
    expect(previewSound(book)).toMatchObject({ sounds: [{ id: S1, src: FOREST }], cues: [{ pageIndex: 1 }] });
    expect(previewSound(createBook({ title: 'x', author: '', shape: 'square', interiorPages: 2 }).book)).toBeNull();
  });

  it('opened: attached through the panel’s output, started, its control in the bar, its source in the header', () => {
    const { reader, made, options } = fakeReader();
    const book = sounding();
    const keys = createRef<HTMLElement>();
    const view = render(<PreviewSound reader={reader} engine={engine} book={book} open bytes={bytes} keys={keys} />);
    expect(made).toHaveLength(1);
    expect(options[0]).toMatchObject({ resumeOnReturn: false, sound: { sounds: [{ src: FOREST }] } });
    expect(made[0].snapshot().started).toBe(true);
    const control = view.container.querySelector('.mph-preview-sound .mph-sound');
    expect(control?.getAttribute('data-state')).toBe('on');
    const source = useSound.getState().sources.find(s => s.owner.kind === 'app' && s.owner.id === 'book');
    expect(source).toMatchObject({ title: 'Ma Petite Histoire · Pipo', detail: 'Aperçu · ambiance Forêt' });

    view.rerender(<PreviewSound reader={reader} engine={engine} book={book} open={false} bytes={bytes} keys={keys} />);
    expect(made[0].disposed).toBe(true);
    expect(view.container.querySelector('.mph-sound')).toBeNull();
    expect(useSound.getState().sources).toHaveLength(0);
  });

  it('not open, or no engine yet, or a book without sounds: nothing', () => {
    const { reader, made } = fakeReader();
    const keys = createRef<HTMLElement>();
    const silent = createBook({ title: 'x', author: '', shape: 'square', interiorPages: 2 }).book;
    const view = render(
      <PreviewSound reader={reader} engine={engine} book={sounding()} open={false} bytes={bytes} keys={keys} />,
    );
    view.rerender(<PreviewSound reader={reader} engine={null} book={sounding()} open bytes={bytes} keys={keys} />);
    view.rerender(<PreviewSound reader={reader} engine={engine} book={silent} open bytes={bytes} keys={keys} />);
    expect(made).toHaveLength(0);
    expect(view.container.childElementCount).toBe(0);
  });
});
