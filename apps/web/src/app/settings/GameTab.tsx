// Partie: the activity first (the host changes it, the others read it: GameInfo.tsx), then its settings — each
// activity's own, from its entry in the registry (app/activities.ts) — and the reset of its ranking. An activity
// announced (« Bientôt ») is in the list, marked and not choosable.
import { ACTIVITY_NAMES, SCORE_NAMES, scoreKey, type ActivityChoice } from '@slopesque/shared';
import { useState } from 'react';
import { ACTIVITIES, ACTIVITY_LIST } from '../activities';
import type { AnyActivity } from '../activity';
import { request } from '../net';
import { useStore } from '../store';
import { GameInfo } from './GameInfo';
import { Button, ConfirmDialog, DrawerHeading, Field, Note, Select } from '../../design';

/** The « Activité » list: every activity in the protocol's order, an announced one marked « (bientôt) » and greyed. */
export const activityOptions = (list: readonly AnyActivity[] = ACTIVITY_LIST) =>
  (Object.keys(ACTIVITY_NAMES) as ActivityChoice['activity'][]).flatMap(k => {
    const a = list.find(x => x.key === k);
    return a ? [{ value: k, label: `${ACTIVITY_NAMES[k]}${a.soon ? ' (bientôt)' : ''}`, disabled: !!a.soon }] : [];
  });

export function GameTab() {
  const room = useStore(s => s.room),
    me = useStore(s => s.account)?.id,
    fail = useStore(s => s.fail);
  const [resetting, setResetting] = useState(false);
  if (!room) return <Note>Entre dans un salon pour voir sa partie.</Note>;
  if (room.host !== me) return <GameInfo />;
  const act = ACTIVITIES[room.activity.activity],
    key = scoreKey(room.activity);
  const ack = (r: { ok: boolean; error?: string }) => {
    if (!r.ok) fail(r.error ?? '');
  };
  const choose = async (v: string) => {
    const a = ACTIVITY_LIST.find(x => x.key === v && !x.soon);
    if (a) ack(await request('activity:choose', { choice: a.alone(room) }));
  };
  return (
    <>
      <Field label="Activité">
        <Select value={act.key} onChange={v => void choose(v)} options={activityOptions()} />
      </Field>
      <Note>{act.partie.help}</Note>
      <DrawerHeading>{act.partie.title}</DrawerHeading>
      <act.partie.Settings />
      {act.partie.rounds && <Note>Les changements faits pendant un tour en cours s'appliquent à sa fin.</Note>}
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
                ack(await request('score:reset'));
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
