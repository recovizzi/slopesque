// What the sounds' tests share: a book open in a studio session (in memory, a fake drawing kit), its sounds' tab
// and windows rendered in it, a sound added to the book, a codec that compresses nothing (happy-dom has no Web Audio).
import { addSound, type Sound } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { render } from '@testing-library/react';
import type { EngineKit } from '../../../draw/editor';
import { MemoryBooks } from '../../storage';
import { bookAssets } from '../../session/assets';
import { openSession, type Live } from '../../session/live';
import { loadPage } from '../../session/pages';
import { StudioProvider } from '../../session/state';
import { ImportSound } from './ImportSound';
import type { SoundCodec } from './import';
import { editPlan } from './model';
import { PageSounds } from './PageSounds';
import { SoundsTab } from './SoundsTab';

let n = 0;
export const sessions: Live[] = [];

/** `kit`: the tests' fake drawing kit (theirs to import). */
export async function openBook(kit: EngineKit) {
  const store = MemoryBooks.open(`http://s|sounds-${++n}`);
  const b = squareBook();
  await store.create(b);
  const o = await store.open(b.book.id);
  if (!o.ok) throw new Error('not opened');
  const live = openSession({ store, book: o.book, writable: true, thumbs: o.thumbs, kit, delay: 0 });
  sessions.push(live);
  await loadPage(live, live.s.getState().current);
  return { live, store, b, assets: bookAssets(store, b.book.id) };
}

/** A sound of the book (no file behind it). */
export function given(live: Live, kind: Sound['kind'], name: string, id: string): Sound {
  const s: Sound = {
    id,
    name,
    assetId: 'c'.repeat(64),
    kind,
    durationS: 3,
    bytes: 38_000,
    quality: 'normal',
    volume: 1,
  };
  editPlan(live, p => addSound(p, s));
  return s;
}

/** A codec that reads every file as `durationS` of silence and gives `mp3` back (or waits, or fails). */
export function fakeCodec(o: { durationS?: number; encode?: SoundCodec['encode']; refuse?: Error } = {}): SoundCodec {
  return {
    decode: () =>
      o.refuse
        ? Promise.reject(o.refuse)
        : Promise.resolve({ durationS: o.durationS ?? 3, channels: [new Float32Array(4)] }),
    encode:
      o.encode ??
      ((_, __, e) => {
        e.onProgress?.(0.5);
        return Promise.resolve(Uint8Array.of(0xff, 0xfb, 0x90, 0x64));
      }),
  };
}

export const SOUND_IDS = ['01JF00000000000000000000A1', '01JF00000000000000000000A2', '01JF00000000000000000000A3'];

/** The Sons tab, the Page tab's sounds and the import window of an open book. */
export function renderSounds(
  o: Awaited<ReturnType<typeof openBook>>,
  p: { codec?: SoundCodec; onPreview?: (id: string) => void; say?: (m: string) => void } = {},
) {
  const say = p.say ?? (() => {});
  const onPreview = p.onPreview ?? (() => {});
  return render(
    <StudioProvider value={o.live.s}>
      <SoundsTab live={o.live} assets={o.assets} say={say} onPreview={onPreview} />
      <PageSounds live={o.live} onPreview={onPreview} />
      <ImportSound live={o.live} assets={o.assets} say={say} {...(p.codec && { codec: p.codec })} />
    </StudioProvider>,
  );
}
