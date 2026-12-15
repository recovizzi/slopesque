// The preview's sound (spec F-176, F-177, F-178b, F-178c): while the preview is open, the book's audio attached to its
// engine — through the panel's one output (`bookOutput()`: the master volume and « Couper le son » apply), never
// playing again by itself when the panel comes back (`resumeOnReturn: false`: the play button does) —, started at once
// (opening the preview is the first gesture), its source in the header's player (`useBookSound`: one book sound at a
// time, paused when the panel goes away), the reader's own sound control in the bar (`mountSoundControl`, `M` on the
// preview); all of it disposed when the preview closes. A book without sounds has none of it.
import type { Book } from '@slopesque/book';
import { manifestSound } from '@slopesque/book/sound';
import type { SoundTarget } from '@slopesque/book-reader';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { bookOutput, previewDetail, useBookSound, type BookSoundPlayer } from '../sound';
import type { Reader } from './reader';

type Attach = Reader['attachAudio'];
/** The engine the sound listens to (its places, its arrival). */
export type SoundEngine = Parameters<Attach>[0];
/** What the preview drives of the book's audio: the control's target and the header's player. */
export type PreviewAudio = SoundTarget & BookSoundPlayer & { dispose(): void };

/** What the sound takes of the engine's module. */
export interface SoundReader {
  attachAudio(engine: SoundEngine, o: Parameters<Attach>[1]): PreviewAudio | null;
  mountSoundControl: Reader['mountSoundControl'];
}

/** What the preview's sound reads of its host: a sound's bytes by its asset. */
export type SoundBytes = (assetId: string) => Promise<ArrayBuffer>;

/** The book's sounds as the reader plays them (null: the book makes none). */
export const previewSound = (book: Pick<Book, 'sound' | 'pages'>) =>
  manifestSound(
    book.sound,
    book.pages.map(p => p.id),
    s => s.assetId,
  );

/** One value its effects set, read by the render (`useSyncExternalStore`). */
function holder<T>() {
  let value: T | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(v: T | null) {
      value = v;
      listeners.forEach(f => f());
    },
    subscribe(f: () => void) {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
  };
}

export interface PreviewSoundProps {
  reader: SoundReader;
  engine: SoundEngine | null;
  book: Book;
  open: boolean;
  bytes: SoundBytes;
  /** Where `M` is listened to (the preview's frame). */
  keys: RefObject<HTMLElement | null>;
}

/** The book's audio while the preview is open, and its control (null: no sound). */
export function PreviewSound({ reader, engine, book, open, bytes, keys }: PreviewSoundProps) {
  const sound = useMemo(() => previewSound(book), [book]);
  const plan = useMemo(() => (sound ? JSON.stringify(sound) : null), [sound]);
  const [slot] = useState(() => holder<PreviewAudio>());
  const audio = useSyncExternalStore(slot.subscribe, slot.get);
  const read = useRef(bytes);
  const control = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    read.current = bytes;
  });

  useEffect(() => {
    if (!open || !engine || !plan) return;
    const made = reader.attachAudio(engine, {
      sound: JSON.parse(plan),
      load: src => read.current(src),
      output: bookOutput(),
      resumeOnReturn: false,
    });
    if (!made) return;
    made.start();
    slot.set(made);
    return () => {
      slot.set(null);
      made.dispose();
    };
  }, [reader, engine, open, plan, slot]);

  useEffect(() => {
    const at = control.current;
    if (!audio || !at) return;
    const mounted = reader.mountSoundControl(book.language, audio, keys.current);
    at.append(mounted.element);
    return () => mounted.dispose();
  }, [reader, audio, book.language, keys]);

  const names = useMemo(() => new Map(book.sound.sounds.map(s => [s.id, s.name])), [book.sound.sounds]);
  useBookSound(audio, book.title, () => {
    const id = audio?.snapshot().ambiance ?? null;
    return previewDetail(id ? (names.get(id) ?? null) : null);
  });

  return sound ? <span ref={control} className="mph-preview-sound" /> : null;
}
