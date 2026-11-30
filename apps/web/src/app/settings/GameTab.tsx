// Partie: the activity first (the host changes it, the others read it: GameInfo.tsx), then its settings — each
// activity's own — and the reset of its ranking.
import {
  ACTIVITY_NAMES,
  CARD_GAMES,
  READY_ACTIVITIES,
  SCORE_NAMES,
  cardsChoice,
  scoreKey,
  type ActivityChoice,
} from '@slopesque/shared';
import { useState } from 'react';
import { request } from '../net';
import { useStore } from '../store';
import { CardsSettings } from './CardsSettings';
import { GameInfo } from './GameInfo';
import { ACT_HELP, SETTINGS_TITLES } from './texts';
import { Button, ConfirmDialog, Field, Note, Select } from '../../design';
import { DiskSettings } from '../../features/disk/DiskSettings';
import { PollSettings } from '../../features/poll/PollWheel';
import { WebSettings } from '../../features/web/WebSettings';

/** The activity alone, as « Activité » picks it: the Demi-disque keeps its mode, the cards start with the first game
 *  (the Tarot's seats: the table's). */
const choiceOf = (a: ActivityChoice['activity']): ActivityChoice =>
  a === 'disk' ? { activity: 'disk', mode: null } : a === 'cards' ? cardsChoice(CARD_GAMES[0].key) : { activity: a };

/** The settings of the activity, for the host. */
function ActivitySettings({ act }: { act: string }) {
  if (act === 'disk') return <DiskSettings />;
  if (act === 'poll') return <PollSettings />;
  if (act === 'lowtide') return <WebSettings />;
  if (act === 'cards') return <CardsSettings />;
  if (act === 'wheel')
    return (
      <Note>
        Les propositions et leurs poids se règlent dans la zone de jeu : tout le monde voit la roue se construire.
      </Note>
    );
  return (
    <Note>
      Rien à régler : le chat prend toute la place, la liste des joueurs est à gauche. Les scores ne bougent pas.
    </Note>
  );
}

export function GameTab() {
  const room = useStore(s => s.room),
    me = useStore(s => s.account)?.id,
    fail = useStore(s => s.fail);
  const [resetting, setResetting] = useState(false);
  if (!room) return <Note>Entre dans un salon pour voir sa partie.</Note>;
  if (room.hostId !== me) return <GameInfo />;
  const act = room.activity.activity,
    key = scoreKey(room.activity);
  const ack = (r: { ok: boolean; error?: string }) => {
    if (!r.ok) fail(r.error ?? '');
  };
  const choose = async (a: ActivityChoice['activity']) =>
    ack(await request('activity:choose', { choice: choiceOf(a) }));
  return (
    <>
      <Field label="Activité">
        <Select
          value={act}
          onChange={v => void choose(v as ActivityChoice['activity'])}
          options={Object.entries(ACTIVITY_NAMES).map(([k, n]) => {
            const ready = READY_ACTIVITIES.includes(k as ActivityChoice['activity']);
            return { value: k, label: `${n}${ready ? '' : ' (bientôt)'}`, disabled: !ready };
          })}
        />
      </Field>
      <Note>{ACT_HELP[act]}</Note>
      <hr className="sep" />
      <h3 className="section">{SETTINGS_TITLES[act]}</h3>
      <ActivitySettings act={act} />
      {(act === 'disk' || act === 'poll' || act === 'cards') && (
        <Note>Les changements faits pendant un tour en cours s'appliquent à sa fin.</Note>
      )}
      {key && (
        <>
          <hr />
          <Button variant="danger" icon="reset" onClick={() => setResetting(true)}>
            Réinitialiser la partie
          </Button>
          {resetting && (
            <ConfirmDialog
              title="Réinitialiser la partie ?"
              confirm="Réinitialiser"
              onCancel={() => setResetting(false)}
              onConfirm={async () => {
                setResetting(false);
                ack(await request('game:reset'));
              }}
            >
              Les scores du classement {SCORE_NAMES[key]} sont effacés : tout le monde repart de zéro. Le palmarès est
              gardé.
            </ConfirmDialog>
          )}
          <Note>
            Remet le classement {SCORE_NAMES[key]} à zéro (les autres jeux gardent le leur). Le palmarès est toujours
            gardé.
          </Note>
        </>
      )}
    </>
  );
}
