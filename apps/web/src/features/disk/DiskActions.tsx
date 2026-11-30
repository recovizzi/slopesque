// Under the board, what my role does in each phase of a round (openspec: round-flow): the host writes his word and
// launches the round once his answer is placed; a candidate validates his ray or seat; a spectator may join; then
// everyone sees the results (the host's points: the candidates' average), in the card games' look.
import { useState } from 'react';
import type { DiskView, IntentArgs, MemberView } from '@slopesque/shared';
import { usePlayers } from '../../app/players';
import { Badge, Button, Chip, HostNext, PlayerName, ResultsPanel, ScoreRow, Stack, TextInput, Who } from '../../design';
import { gapText, rankedResults, type Mode, type Role } from './round-model';

/** An intent of the Demi-disque, its error shown under the actions; true when accepted. */
export type Send = <N extends 'disk:start' | 'disk:guess' | 'disk:join' | 'disk:next'>(
  name: N,
  ...body: IntentArgs<N>
) => Promise<boolean>;

interface Props {
  d: DiskView;
  role: Role;
  mode: Mode;
  pick: number | null;
  host?: MemberView;
  send: Send;
}

export function DiskActions(p: Props) {
  if (p.d.phase === 'lobby' || p.d.phase === 'writing')
    return p.role === 'host' ? <HostWord {...p} /> : <Waiting {...p} />;
  if (p.d.phase === 'guessing') return <Guessing {...p} />;
  return <Results {...p} />;
}

const Join = ({ send }: { send: Send }) => (
  <Button size="big" onClick={() => void send('disk:join')}>
    Participer
  </Button>
);

/** The host's word, launched once his ray (or column) is placed on the board. */
function HostWord({ mode, pick, send }: Props) {
  const [word, setWord] = useState('');
  return (
    <Stack
      as="form"
      align="center"
      className="disk-actions"
      onSubmit={async e => {
        e.preventDefault();
        if (pick === null || !word.trim()) return;
        if (await send('disk:start', { word: word.trim(), target: pick })) setWord('');
      }}
    >
      <div className="word-row">
        <TextInput
          className="word-input"
          name="word"
          placeholder="Ton mot"
          maxLength={40}
          autoComplete="off"
          value={word}
          onChange={e => setWord(e.target.value)}
        />
        <Button type="submit" disabled={!word.trim() || pick === null}>
          Lancer le tour
        </Button>
      </div>
      <p className="disk-hint">
        {mode === 'amphi'
          ? 'Écris un mot, puis clique sur une colonne de sièges pour placer ta réponse.'
          : 'Écris un mot, puis clique dans le demi-disque pour placer ton rayon.'}
      </p>
    </Stack>
  );
}

function Waiting({ role, host, send }: Props) {
  return (
    <Stack align="center" className="disk-actions">
      <p className="disk-hint">
        {host ? (
          <>
            <Who name={host.name} hue={host.hue} /> choisit un mot…
          </>
        ) : (
          "En attente d'un hôte…"
        )}
      </p>
      {role === 'spectator' && <Join send={send} />}
    </Stack>
  );
}

/** Who has validated, among the candidates. */
function Chips({ d, host }: Props) {
  const players = usePlayers();
  return (
    <Stack as="ul" dir="row" wrap gap={3} justify="center" className="disk-chips">
      {[...players.members.values()]
        .filter(m => m.playing && m.id !== host?.id)
        .map(m => (
          <Chip key={m.id} color={players.color(m.id)} done={m.id in d.guesses}>
            {m.name}
          </Chip>
        ))}
    </Stack>
  );
}

function Guessing(p: Props) {
  const { d, role, mode, pick, send } = p;
  const me = usePlayers().me;
  const thing = mode === 'amphi' ? 'siège' : 'rayon';
  const word = <div className="word">« {d.word} »</div>;
  if (role !== 'candidate')
    return (
      <Stack align="center" className="disk-actions">
        {word}
        <p className="disk-hint">Les candidats choisissent leur {thing}…</p>
        <Chips {...p} />
        {role === 'spectator' && <Join send={send} />}
      </Stack>
    );
  return (
    <Stack align="center" className="disk-actions">
      {word}
      {me in d.guesses ? (
        <p className="disk-hint">{mode === 'amphi' ? 'Siège validé' : 'Rayon validé'}. En attente des autres…</p>
      ) : (
        <>
          <Button
            size="big"
            disabled={pick === null}
            onClick={() => void (pick !== null && send('disk:guess', { value: pick }))}
          >
            Valider mon {thing}
          </Button>
          <p className="disk-hint">
            {mode === 'amphi'
              ? 'Clique sur un siège libre : où places-tu ce mot ?'
              : 'Clique dans le demi-disque : où places-tu ce mot ?'}
          </p>
        </>
      )}
      <Chips {...p} />
    </Stack>
  );
}

/** The reveal: each candidate's points (best first), the host's (the candidates' average), then the next round. The
 *  e2e reads `.results .result`, `.perfect` and `.pts`. */
function Results({ d, role, mode, host, send }: Props) {
  const players = usePlayers();
  const rows = rankedResults(d);
  return (
    <ResultsPanel
      className="results"
      title={`« ${d.word} »`}
      note={rows.length ? undefined : "Personne n'a validé."}
      footer={
        <HostNext
          host={role === 'host'}
          size="big"
          label="Tour suivant"
          waiting={`${host?.name ?? "L'hôte"} prépare le tour suivant…`}
          onNext={() => void send('disk:next')}
        />
      }
    >
      {rows.map(([id, r]) => (
        <ScoreRow
          key={id}
          className="result"
          color={players.color(id)}
          who={<PlayerName name={players.name(id)} />}
          detail={gapText(mode, r.distance)}
          badge={
            r.perfect && (
              <Badge tone="ok" className="perfect">
                PERFECT
              </Badge>
            )
          }
          points={r.points}
        />
      ))}
      {host && (
        <ScoreRow
          className="result result-host"
          color={players.color(host.id)}
          who={<PlayerName name={host.name} host />}
          detail="moyenne des candidats"
          points={d.hostPoints ?? 0}
        />
      )}
    </ResultsPanel>
  );
}
