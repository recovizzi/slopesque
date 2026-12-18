// The page turn's noise, chosen (openspec add-book-app, book-app « Le bruit de page du livre », R4-08; F-174, F-174b):
// « Aucun » (a new book's), « Froissement (intégré) » (the reader's own), one of the book's effects (or the sound
// chosen, whatever its kind), and in the Sons tab « Importer un son… » — the import window, the effect proposed, the
// sound chosen once imported, one step —; ▶ listens to it (the rustle too, from the reader's module); a sound longer
// than PAGE_TURN_PLAY_S says only its start is heard. The Sons tab and Terminer › Présentation show it; each choice a step
// of the structure's history.
import {
  choosePageTurn,
  PAGE_TURN_NONE,
  PAGE_TURN_PLAY_S,
  PAGE_TURN_RUSTLE,
  pageTurnOf,
  type SoundPlan,
} from '@slopesque/book';
import { useRef } from 'react';
import { Field, FileInput, IconButton, Note, Select, Stack } from '../../../../design';
import { loadReader } from '../../preview/reader';
import type { BookAssets } from '../assets';
import type { Live } from '../session/live';
import { useStudio } from '../session/state';
import { askImport, isSoundFile, SOUND_ACCEPT } from './import';
import { editPlan } from './model';
import { useListen, type Heard } from './use-listen';

/** « Importer un son… » among the choices (never a sound's id: those are ULIDs, upper case). */
const IMPORT = 'import';
export const LONG_TURN = `Comme bruit de page, seules ses ${PAGE_TURN_PLAY_S} premières secondes s’entendront.`;

const RUSTLE: Heard = {
  id: PAGE_TURN_RUSTLE,
  name: 'Froissement',
  volume: 1,
  bytes: async () => (await loadReader()).rustleBytes(),
};

/** The sound the page turns play, when it is one of the book's. */
export const pageTurnSound = (plan: SoundPlan) =>
  plan.pageTurnSound ? (plan.sounds.find(s => s.id === plan.pageTurnSoundId) ?? null) : null;

export interface PageTurnChoiceProps {
  live: Live;
  assets: BookAssets;
  say(message: string): void;
  /** « Importer un son… » offered (the Sons tab, where the import window opens). */
  importable?: boolean;
}

export function PageTurnChoice({ live, assets, say, importable }: PageTurnChoiceProps) {
  const plan = useStudio(s => s.book.sound);
  const title = useStudio(s => s.book.title);
  const writable = useStudio(s => s.writable);
  const listen = useListen(assets, title, say);
  const field = useRef<HTMLInputElement>(null);
  const choice = pageTurnOf(plan);
  const own = pageTurnSound(plan);
  const heard = choice === PAGE_TURN_NONE ? null : own;
  const playing = listen.state(own ? own.id : PAGE_TURN_RUSTLE) === 'playing';
  const options = [
    { value: PAGE_TURN_NONE, label: 'Aucun' },
    { value: PAGE_TURN_RUSTLE, label: 'Froissement (intégré)' },
    ...plan.sounds.filter(s => s.kind === 'effect' || s.id === own?.id).map(s => ({ value: s.id, label: s.name })),
    ...(importable && writable ? [{ value: IMPORT, label: 'Importer un son…' }] : []),
  ];
  const take = (files: File[]) => {
    const file = files.find(isSoundFile) ?? files[0];
    if (file) askImport(live, { kind: 'new', file, turn: true });
  };
  return (
    <>
      <Field label="Bruit de page" as="div" help="Joué à chaque page tournée, par-dessus les sons du livre.">
        <Stack dir="row" gap={2} align="center">
          <Select
            className="mph-page-turn-choice"
            aria-label="Bruit de page"
            value={choice}
            options={options}
            disabled={!writable}
            onChange={v => (v === IMPORT ? field.current?.click() : editPlan(live, p => choosePageTurn(p, v)))}
          />
          <IconButton
            icon={playing ? 'pause' : 'playSm'}
            size="sm"
            label={playing ? 'Mettre en pause le bruit de page' : 'Écouter le bruit de page'}
            disabled={choice === PAGE_TURN_NONE}
            onClick={() => (heard ? listen.toggle(heard) : listen.toggleHeard(RUSTLE))}
          />
        </Stack>
      </Field>
      {own && own.durationS > PAGE_TURN_PLAY_S && <Note>{LONG_TURN}</Note>}
      {importable && <FileInput ref={field} accept={SOUND_ACCEPT} aria-label="Son du bruit de page" onFiles={take} />}
    </>
  );
}
