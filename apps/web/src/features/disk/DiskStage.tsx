// The Demi-disque on the stage (openspec: semicircle-disk, round-flow, amphitheatre-mode): the topic, the answer time,
// the board (the half disk, or the Amphithéâtre's seats), the actions of my role, the results. The server decides,
// the panel only shows and sends intents; what the board shows to me is round-model.ts.
import { useState } from 'react';
import { Disk, hueColor } from '@slopesque/engines';
import { useServerNow } from '../../app/hooks';
import { request } from '../../app/net';
import { usePlayers } from '../../app/players';
import { useStore } from '../../app/store';
import { Dot, Note, StageHead, StageLayout, Timer } from '../../design';
import { formatDuration } from '../../lib/time';
import { AmphiBoard } from './AmphiBoard';
import { DiskActions, type Send } from './DiskActions';
import { DiskBoard } from './DiskBoard';
import { amphiMarks, canPick, diskRays, modeOf, roleOf, seatLost, type Painter } from './round-model';

export function DiskStage() {
  const room = useStore(s => s.room)!,
    players = usePlayers(),
    me = players.me;
  const d = room.disk;
  const host = room.hostId ? players.members.get(room.hostId) : undefined;
  const role = roleOf(room.hostId, me, !!players.members.get(me)?.playing);
  const mode = modeOf(d);
  const [pick, setPick] = useState<number | null>(null),
    [note, setNote] = useState('');
  // derived during the render, not by an effect: a new phase or round, my pick and the note start afresh; else new
  // guesses (Amphithéâtre): someone validated the seat I had picked first (checked when they change, not my pick)
  const roundKey = `${d.phase}|${d.round}`,
    [seen, setSeen] = useState({ round: roundKey, guesses: d.guesses });
  if (seen.round !== roundKey) {
    setSeen({ round: roundKey, guesses: d.guesses });
    setPick(null);
    setNote('');
  } else if (seen.guesses !== d.guesses) {
    setSeen({ round: roundKey, guesses: d.guesses });
    if (seatLost(d, me, pick)) {
      setPick(null);
      setNote("Ce siège vient d'être pris.");
    }
  }

  // the answer time, from the server's deadline (my clock corrected)
  const now = useServerNow(200, d.phase === 'guessing');
  const left = d.deadline ? Math.max(0, d.deadline - now) : 0,
    total = d.rules.roundSeconds * 1000;

  const send: Send = async (name, ...body) => {
    const r = await request(name, ...body);
    setNote(r.ok ? '' : r.error);
    return r.ok;
  };
  const painter: Painter = {
    color: players.color,
    name: id => players.name(id),
    hostColor: host ? hueColor(host.hue) : 'var(--disk-host-unknown)',
    hostName: host?.name ?? '?',
  };
  const can = canPick(d, role, me);
  const marks = mode === 'amphi' ? amphiMarks(d, role, me, pick, painter) : { column: null, seats: [] };
  const head = (
    <StageHead
      title={d.rules.topic}
      sub={
        <>
          Tour {d.round} · hôte{' '}
          {host ? (
            <>
              <Dot color={hueColor(host.hue)} />
              {host.name}
            </>
          ) : (
            '—'
          )}
        </>
      }
      timer={
        d.phase === 'guessing' && (
          <Timer ratio={left / total} urgent={left < 5000}>
            {formatDuration(left, 'seconds')}
          </Timer>
        )
      }
    />
  );
  return (
    <StageLayout
      head={head}
      actions={
        <>
          <DiskActions d={d} role={role} mode={mode} pick={pick} host={host} send={send} />
          {note && <Note tone="alert">{note}</Note>}
        </>
      }
    >
      <div className="disk-box">
        <div data-disk>
          <DiskBoard
            rays={mode === 'ray' ? diskRays(d, role, me, pick, painter) : []}
            tolerance={Disk.TOLERANCE}
            interactive={mode === 'ray' && can}
            hidden={mode !== 'ray'}
            onPick={setPick}
          />
          <AmphiBoard
            pick={mode === 'amphi' && can ? (role === 'host' ? 'column' : 'seat') : null}
            column={marks.column}
            marks={marks.seats}
            hidden={mode !== 'amphi'}
            onPick={setPick}
          />
        </div>
        <div className="disk-ends">
          <span>{d.rules.left}</span>
          <span>{d.rules.right}</span>
        </div>
      </div>
    </StageLayout>
  );
}
