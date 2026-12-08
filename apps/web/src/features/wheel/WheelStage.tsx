// The Roulette on the stage (openspec: roulette-activity): the host builds a wheel of propositions, each with an
// optional weight; everyone watches it being built. On the draw, the server draws an angle and the needle stops on
// it: the sector under the needle wins. The panel shows and sends intents.
import { ACTIVITY_NAMES } from '@slopesque/shared';
import { useState } from 'react';
import { Wheel as Rules } from '@slopesque/engines';
import { useClockSkew } from '../../app/hooks';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { Button, Note, ScrollArea, Stack, StageActions, StageHead, StageLayout, StageWord } from '../../design';
import { winnerText, type WheelItem } from './model';
import { Wheel } from './Wheel';
import { WheelEditor } from './WheelEditor';
import { WheelLegend } from './WheelLegend';
import { useInRoom } from '../../app/session';

/** A hint under the actions, at the size of the text around it. */
const Hint = ({ children }: { children: string }) => (
  <Note align="center" size="inherit">
    {children}
  </Note>
);

export function WheelStage() {
  const room = useInRoom(),
    me = useStore(s => s.account)!.id,
    skew = useClockSkew();
  const wv = room.wheel,
    hosting = room.hostId === me,
    host = room.members.find(m => m.id === room.hostId);
  const writing = wv.phase === 'writing',
    building = hosting && writing; // my edits are shown before the server sends them back
  // my edits belong to one building of the wheel (each one has its round): a new one starts from the server's wheel
  const [edit, setEdit] = useState<{ round: number; items: WheelItem[] } | null>(null);
  const items = building && edit?.round === wv.round ? edit.items : wv.items;
  const [note, setNote] = useState('');

  const change = (next: WheelItem[]) => {
    setEdit({ round: wv.round, items: next });
    void request('wheel:set-items', { items: next }).then(r => setNote(r.ok ? '' : r.error));
  };
  const spin = async () => {
    const r = await request('wheel:spin');
    setNote(r.ok ? '' : r.error);
  };
  const drawn = !writing && wv.spin ? wv.spin : null,
    winner = wv.phase === 'result' && wv.spin ? wv.spin.winner : null;
  const hostName = host?.name ?? "L'hôte";

  let actions;
  if (writing)
    actions = building ? (
      <StageActions>
        <Button size="big" disabled={!!Rules.problem(items)} onClick={() => void spin()}>
          Lancer la roue
        </Button>
        <Hint>Les autres joueurs voient la roue se construire.</Hint>
      </StageActions>
    ) : (
      <StageActions>
        <Hint>{`${hostName} construit la roue…`}</Hint>
      </StageActions>
    );
  else if (wv.phase === 'spinning')
    actions = (
      <StageActions>
        <Hint>La roue tourne…</Hint>
      </StageActions>
    );
  else {
    const w = winnerText(wv.spin!);
    actions = (
      <StageActions>
        <StageWord data-winner>{`« ${w.label} »`}</StageWord>
        <Hint>{`${w.share} % de chances · aiguille arrêtée à ${w.angle}°`}</Hint>
        {hosting ? (
          <Stack dir="row" wrap justify="center">
            <Button size="big" onClick={() => void spin()}>
              Relancer
            </Button>
            <Button
              variant="ghost"
              size="big"
              onClick={() => void request('wheel:continue').then(r => setNote(r.ok ? '' : r.error))}
            >
              Modifier la roue
            </Button>
          </Stack>
        ) : (
          <Hint>{`${hostName} prépare le prochain tirage…`}</Hint>
        )}
      </StageActions>
    );
  }

  return (
    <StageLayout
      head={<StageHead title={ACTIVITY_NAMES.wheel} sub={`Tirage ${wv.round} · hôte ${host?.name ?? '—'}`} />}
      actions={
        <>
          {actions}
          {note && <Note tone="alert">{note}</Note>}
        </>
      }
    >
      <div className="wheel-box">
        <div className="wheel-holder">
          <Wheel items={building ? items : (drawn?.items ?? wv.items)} winner={winner} spin={drawn} skew={skew} />
        </div>
        <ScrollArea className="wheel-side" viewClassName="wheel-side-view">
          {building ? (
            <WheelEditor items={items} onChange={change} />
          ) : (
            <WheelLegend items={drawn?.items ?? wv.items} winner={winner} />
          )}
        </ScrollArea>
      </div>
    </StageLayout>
  );
}
