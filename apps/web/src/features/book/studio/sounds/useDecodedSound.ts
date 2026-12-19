// The sound the import window reads first: the file chosen, or the sound the book keeps (to replace it or compress it
// again), decoded by the codec. Refused with the reason when the browser can't; its channels are kept for the encoder.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Sound } from '@slopesque/book';
import { SoundRefused, type DecodedSound } from '../../sound';
import type { BookAssets } from '../../session/assets';
import type { SoundCodec } from './import';

export type Reading = { kind: 'reading' } | { kind: 'ready' } | { kind: 'failed'; message: string };

export interface DecodedSoundSource {
  /** The file chosen (null: the sound the book keeps, `was`). */
  file: File | null;
  was: Sound | null;
  assets: BookAssets;
  codec: SoundCodec;
  /** Called once the sound is read. */
  onDecoded(sound: DecodedSound): void;
}

export function useDecodedSound({ file, was, assets, codec, onDecoded }: DecodedSoundSource) {
  const [reading, setReading] = useState<Reading>({ kind: 'reading' });
  const [durationS, setDuration] = useState(0);
  const [kept, setKept] = useState<Blob | null>(null);
  const decoded = useRef<DecodedSound | null>(null);
  const decodedEvent = useEffectEvent(onDecoded);

  useEffect(() => {
    let alive = true;
    const source: Promise<Blob | null> = file
      ? Promise.resolve(file)
      : was
        ? assets.blob(was.assetId)
        : Promise.resolve(null);
    void source
      .then(blob => {
        if (!blob) throw new SoundRefused('Ce son n’est plus dans le livre.');
        if (alive && !file) setKept(blob);
        return codec.decode(blob);
      })
      .then(
        sound => {
          if (!alive) return;
          decoded.current = sound;
          setDuration(sound.durationS);
          decodedEvent(sound);
          setReading({ kind: 'ready' });
        },
        (e: unknown) =>
          alive && setReading({ kind: 'failed', message: e instanceof SoundRefused ? e.message : String(e) }),
      );
    return () => {
      alive = false;
    };
  }, [file, was, assets, codec]);

  return {
    reading,
    durationS,
    kept,
    /** The decoded sound, for the encoder. */
    take: () => decoded.current,
    /** Its channels went to the worker: they can't be used again. */
    drop: () => {
      decoded.current = null;
    },
  };
}
