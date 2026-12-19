// The page turn's noise, chosen (openspec add-book-app, book-app « Le bruit de page du livre »; F-174, F-174b):
// « Aucun » (a new book's), « Froissement (intégré) » (the reader's own), one of the book's effects (or the sound
// chosen, whatever its kind), and where the host offers it « Importer un son… » (the Sons tab: its import window, the
// effect proposed, the sound chosen once imported, one step); ▶ listens to it through the host's listening (one sound
// at a time on a screen; the rustle too, from the reader's module); a sound longer than PAGE_TURN_PLAY_S says only its
// start is heard. The Sons tab and Terminer › Présentation show it; each choice a step of the structure's history.
import {
  choosePageTurn,
  PAGE_TURN_NONE,
  PAGE_TURN_PLAY_S,
  PAGE_TURN_RUSTLE,
  pageTurnOf,
  type SoundPlan,
} from '@slopesque/book';
import { Field, IconButton, Note, Select, Stack } from '../../../design';
import { loadReader } from '../preview/reader';
import { changeSounds } from '../session/history';
import { useStudio } from '../session/state';
import type { Session } from '../session/types';
import type { Heard, Listen } from './useListen';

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
  x: Session;
  /** The screen's listening (one sound at a time there). */
  listen: Listen;
  /** « Importer un son… » offered: what it does (the Sons tab opens its file field). */
  onImport?(): void;
}

export function PageTurnChoice({ x, listen, onImport }: PageTurnChoiceProps) {
  const plan = useStudio(s => s.book.sound);
  const writable = useStudio(s => s.writable);
  const choice = pageTurnOf(plan);
  const own = pageTurnSound(plan);
  const heard = choice === PAGE_TURN_NONE ? null : own;
  const playing = listen.state(own ? own.id : PAGE_TURN_RUSTLE) === 'playing';
  const options = [
    { value: PAGE_TURN_NONE, label: 'Aucun' },
    { value: PAGE_TURN_RUSTLE, label: 'Froissement (intégré)' },
    ...plan.sounds.filter(s => s.kind === 'effect' || s.id === own?.id).map(s => ({ value: s.id, label: s.name })),
    ...(onImport && writable ? [{ value: IMPORT, label: 'Importer un son…' }] : []),
  ];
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
            onChange={v =>
              v === IMPORT ? onImport?.() : changeSounds(x, choosePageTurn(x.s.getState().book.sound, v))
            }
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
    </>
  );
}
