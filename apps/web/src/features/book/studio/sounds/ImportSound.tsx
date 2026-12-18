// The window that brings a sound into the book (openspec add-book-app, book-app « Sons d'un livre »; spec F-170,
// F-171, F-175, T-271): the file read first — refused with the reason when the browser can't —, a small player to hear
// it (or the sound kept, to compress it again) under its name, stopped when the window closes, then its name, its kind
// guessed by its length (more than 20 s: an ambience), its quality and the size it will have; « Importer » compresses
// it in the encoder's worker, the progress in a Meter, « Annuler » stopping it with nothing kept. The same window
// replaces a sound by another file (its pages keep it) or compresses one again at another quality.
import { PAGE_TURN_PLAY_S, type Sound } from '@slopesque/book';
import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Field,
  LoadingState,
  Meter,
  MiniPlayer,
  Modal,
  ModalButtons,
  Note,
  Segmented,
  TextInput,
} from '../../../../design';
import { formatBytes } from '../../../../lib/bytes';
import {
  estimateBytes,
  guessKind,
  SoundRefused,
  useFilePlayer,
  type DecodedSound,
  type SoundQuality,
} from '../../sound';
import type { BookAssets } from '../assets';
import type { Live } from '../session/live';
import { useStudio } from '../session/state';
import type { SoundImport } from '../session/types';
import { BROWSER_CODEC, makeSound, nameOfFile, type SoundCodec } from './import';
import { formatDuration, KIND_WORDS, QUALITY_WORDS } from './model';
import { LONG_TURN } from './PageTurn';

/** The advised length of each kind, seconds (spec T-271: said, never refused). */
export const ADVISED_S: Readonly<Record<Sound['kind'], number>> = { ambiance: 5 * 60, effect: 15 };
const ADVICE: Readonly<Record<Sound['kind'], string>> = {
  ambiance: 'Une ambiance de plus de 5 minutes pèse lourd : elle boucle, 1 à 3 minutes suffisent.',
  effect: 'Un bruitage de plus de 15 secondes couvre la lecture : coupe-le s’il le faut.',
};
const KINDS: Sound['kind'][] = ['ambiance', 'effect'];
const QUALITIES: SoundQuality[] = ['normal', 'light'];
const QUALITY_LABELS: Readonly<Record<SoundQuality, string>> = {
  normal: 'Normale · 96 kb/s',
  light: 'Légère · 64 kb/s mono',
};

type Phase =
  { kind: 'reading' } | { kind: 'ready' } | { kind: 'encoding'; done: number } | { kind: 'failed'; message: string };

export interface ImportSoundProps {
  live: Live;
  assets: BookAssets;
  say(message: string): void;
  codec?: SoundCodec;
}

/** The window, while the studio asks for one (`soundImport`). */
export function ImportSound(p: ImportSoundProps) {
  const asked = useStudio(s => s.soundImport);
  const close = () => p.live.s.getState().set({ soundImport: null });
  if (!asked) return null;
  return <ImportWindow key={asked.n} {...p} asked={asked.what} onClose={close} />;
}

const TITLES: Readonly<Record<SoundImport['kind'], string>> = {
  new: 'Importer un son',
  replace: 'Remplacer un son',
  quality: 'Changer la qualité',
};
const ACTIONS: Readonly<Record<SoundImport['kind'], string>> = {
  new: 'Importer',
  replace: 'Remplacer',
  quality: 'Compresser',
};

function ImportWindow({
  live,
  assets,
  say,
  codec = BROWSER_CODEC,
  asked,
  onClose,
}: ImportSoundProps & {
  asked: SoundImport;
  onClose(): void;
}) {
  const plan = useStudio(s => s.book.sound);
  const title = useStudio(s => s.book.title);
  const [was] = useState(() => (asked.kind === 'new' ? null : (plan.sounds.find(s => s.id === asked.soundId) ?? null)));
  const file = asked.kind === 'quality' ? null : asked.file;
  const [phase, setPhase] = useState<Phase>({ kind: 'reading' });
  const [durationS, setDuration] = useState(0);
  const [name, setName] = useState(() => was?.name ?? (file ? nameOfFile(file.name) : ''));
  const [kind, setKind] = useState<Sound['kind']>(was?.kind ?? 'ambiance');
  const [quality, setQuality] = useState<SoundQuality>(() =>
    asked.kind === 'quality' && was ? (was.quality === 'normal' ? 'light' : 'normal') : (was?.quality ?? 'normal'),
  );
  const [kept, setKept] = useState<Blob | null>(null);
  const player = useFilePlayer(file ?? kept, title, file?.name ?? was?.name ?? '');
  const decoded = useRef<DecodedSound | null>(null);
  const turn = asked.kind === 'new' && !!asked.turn;
  const abort = useRef<AbortController | null>(null);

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
          if (asked.kind === 'new') setKind(turn ? 'effect' : guessKind(sound.durationS));
          setPhase({ kind: 'ready' });
        },
        (e: unknown) =>
          alive && setPhase({ kind: 'failed', message: e instanceof SoundRefused ? e.message : String(e) }),
      );
    return () => {
      alive = false;
      abort.current?.abort();
    };
  }, [file, was, assets, codec, asked.kind, turn]);

  const estimate = formatBytes(estimateBytes(durationS, quality));
  const start = () => {
    const sound = decoded.current;
    if (!sound || phase.kind !== 'ready' || !name.trim()) return;
    const ctl = new AbortController();
    abort.current = ctl;
    setPhase({ kind: 'encoding', done: 0 });
    player.pause();
    makeSound(
      live,
      assets,
      codec,
      sound,
      { name, kind, quality, replace: was?.id ?? null, turn },
      {
        signal: ctl.signal,
        onProgress: done => setPhase({ kind: 'encoding', done }),
      },
    ).then(
      made => {
        abort.current = null;
        onClose();
        say(asked.kind === 'new' ? `« ${made.name} » est dans le livre.` : `« ${made.name} » est changé.`);
      },
      (e: unknown) => {
        abort.current = null;
        if (ctl.signal.aborted) return;
        // the channels went to the worker: the file is read again for another try
        decoded.current = null;
        setPhase({ kind: 'failed', message: e instanceof Error ? e.message : String(e) });
      },
    );
  };
  const cancel = () => {
    abort.current?.abort();
    onClose();
  };

  const about = file
    ? `${file.name} · ${durationS ? `${formatDuration(durationS)} · ` : ''}${formatBytes(file.size)}`
    : was &&
      `${was.name} · ${formatDuration(was.durationS)} · ${formatBytes(was.bytes)} · ${QUALITY_WORDS[was.quality]}`;
  const busy = phase.kind === 'encoding';
  const forTurn = asked.kind === 'new' ? turn : plan.pageTurnSound && plan.pageTurnSoundId === was?.id;
  return (
    <Modal
      title={TITLES[asked.kind]}
      size="sm"
      as="form"
      className="mph-sound-import"
      onClose={cancel}
      onSubmit={e => {
        e.preventDefault();
        start();
      }}
    >
      <p className="mph-sound-import-file">{about}</p>
      <audio {...player.media} />
      {(file ?? kept) && phase.kind !== 'failed' && (
        <MiniPlayer
          className="mph-sound-import-player"
          playing={player.playing}
          position={player.position}
          duration={player.duration || durationS}
          label={file?.name ?? was?.name ?? 'le son'}
          disabled={player.failed || phase.kind !== 'ready'}
          onToggle={player.toggle}
          onSeek={player.seek}
        />
      )}
      {phase.kind === 'reading' && <LoadingState>Lecture du son…</LoadingState>}
      {phase.kind === 'failed' && <Note tone="alert">{phase.message}</Note>}
      {(phase.kind === 'ready' || busy) && (
        <>
          {asked.kind !== 'quality' && (
            <Field label="Nom">
              <TextInput value={name} maxLength={120} disabled={busy} onChange={e => setName(e.target.value)} />
            </Field>
          )}
          {asked.kind === 'new' ? (
            <Field
              as="div"
              label="Type"
              help="Une ambiance joue en boucle sur ses pages ; un bruitage, une fois, par-dessus."
            >
              <Segmented
                label="Type"
                fill
                value={kind}
                onChange={setKind}
                options={KINDS.map(k => ({ value: k, label: KIND_WORDS[k], disabled: busy }))}
              />
            </Field>
          ) : (
            asked.kind === 'replace' && <Note>Ses pages le gardent ; il reste {KIND_WORDS[kind].toLowerCase()}.</Note>
          )}
          {forTurn && durationS > PAGE_TURN_PLAY_S && <Note>{LONG_TURN}</Note>}
          {durationS > ADVISED_S[kind] && <Note tone="pending">{ADVICE[kind]}</Note>}
          <Field as="div" label="Qualité">
            <Segmented
              label="Qualité"
              fill
              value={quality}
              onChange={setQuality}
              options={QUALITIES.map(q => ({ value: q, label: QUALITY_LABELS[q], disabled: busy }))}
            />
          </Field>
          {asked.kind === 'quality' && was?.quality === 'light' && quality === 'normal' && (
            <Note>Recompressé depuis le son du livre : ce que la qualité légère a perdu ne revient pas.</Note>
          )}
          {busy && <Meter value={phase.done} size="sm" label="Compression" />}
          <Note>
            {busy ? `Compression… ${Math.round(phase.done * 100)} % · ` : ''}environ {estimate} une fois compressé
          </Note>
        </>
      )}
      <ModalButtons>
        <Button type="button" variant="ghost" onClick={cancel}>
          {phase.kind === 'failed' ? 'Fermer' : 'Annuler'}
        </Button>
        {phase.kind !== 'failed' && (
          <Button type="submit" busy={busy} busyText="Compression…" disabled={phase.kind !== 'ready' || !name.trim()}>
            {ACTIONS[asked.kind]}
          </Button>
        )}
      </ModalButtons>
    </Modal>
  );
}
