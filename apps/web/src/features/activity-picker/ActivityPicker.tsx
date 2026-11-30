// The /activity window (openspec: chat-activity, Commandes du chat): every kind of activity with a small picture, then
// (where there is one) its exact format — a card game with its number of players, the table's chosen first. The host
// launches it at once; another player proposes it to a vote, which carries the number. The activity played and its
// format are marked « en cours »; choosing them again with the same settings would change nothing: greyed, the reason
// in their help (openspec: update-chat-commands, decisions 8 and 9). An activity the V1 can't play yet is shown greyed
// (« bientôt »).
import { useState } from 'react';
import type { ActivityChoice, CardGameKey, PlayedFormats } from '@slopesque/shared';
import { Badge, Button, Choice, cls, Icon, Modal, Note, Segmented, Stack } from '../../design';
import { ActivityArt } from './ActivityArt';
import { formatView, howText, kindOf, kindOff, KINDS, ready, severalSeats, type Format, type Kind } from './kinds';

interface ActivityPickerProps {
  /** The kind whose formats are shown, or null: every kind. */
  kind: string | null;
  /** The activity played, with its format. */
  activity: ActivityChoice;
  /** What the room plays beyond it: each card game's seats, the Demi-disque's mode. */
  played: PlayedFormats;
  host: boolean;
  /** A vote is already running in the chat. */
  busy: boolean;
  onKind: (k: string | null) => void;
  onPick: (c: ActivityChoice) => void;
  onClose: () => void;
}

export function ActivityPicker(props: ActivityPickerProps) {
  const { kind, activity, played, host, busy, onKind, onPick, onClose } = props;
  const k = KINDS.find(x => x.id === kind);
  return (
    <Modal title="Changer d'activité" className="act-picker" size="lg" closeButton onClose={onClose}>
      <Note className={cls('act-how', !host && busy && 'is-busy')}>
        {!host && <Icon name="vote" />}
        {howText(host, busy)}
      </Note>
      {k?.formats ? (
        <Formats
          k={k}
          activity={activity}
          played={played}
          locked={!host && busy}
          onBack={() => onKind(null)}
          onPick={onPick}
        />
      ) : (
        <ul className="act-grid">
          {KINDS.map(x => {
            const off = kindOff(x),
              on = kindOf(activity.activity) === x.id,
              why = x.choice ? formatView(x.choice, activity, played, null).why : null;
            return (
              <li key={x.id}>
                <Choice
                  layout="tile"
                  className="act-tile"
                  current={on}
                  media={<ActivityArt kind={x.id} />}
                  title={x.name}
                  help={off ? 'Bientôt dans la V1' : (why ?? x.help)}
                  disabled={(!host && busy) || (!!x.choice && off) || !!why}
                  onClick={() => (x.formats ? onKind(x.id) : onPick(x.choice!))}
                >
                  {on && <Badge className="act-now">en cours</Badge>}
                </Choice>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

/** A kind's formats (the Demi-disque's modes, the card games and their numbers of players…), and the way back to every
 *  kind. */
function Formats(p: {
  k: Kind;
  activity: ActivityChoice;
  played: PlayedFormats;
  locked: boolean;
  onBack: () => void;
  onPick: (c: ActivityChoice) => void;
}) {
  // the number of players chosen for each card game: the table's first
  const [seats, setSeats] = useState<Record<CardGameKey, number>>(p.played.seats);
  return (
    <>
      <Button variant="ghost" size="sm" className="act-back" onClick={p.onBack}>
        ← Toutes les activités
      </Button>
      <div className="act-kind-head">
        <ActivityArt kind={p.k.id} />
        <div>
          <b>{p.k.name}</b>
          <small>
            {p.k.id === 'cards'
              ? 'Choisis le nombre de joueurs, puis le jeu ; des robots complètent les places libres'
              : 'Choisis le format'}
          </small>
        </div>
      </div>
      <Stack as="ul" gap={3} className="act-formats">
        {p.k.formats!.map(f => (
          <FormatRow
            key={f.label}
            f={f}
            activity={p.activity}
            played={p.played}
            locked={p.locked}
            onPick={p.onPick}
            seats={f.choice.activity === 'cards' && severalSeats(f) ? seats[f.choice.cardGame] : null}
            onSeats={n => {
              if (f.choice.activity === 'cards') {
                const g = f.choice.cardGame;
                setSeats(s => ({ ...s, [g]: n }));
              }
            }}
          />
        ))}
      </Stack>
    </>
  );
}

/** A format: its choice (marked « en cours » when played; greyed, its reason said, when it would change nothing), and
 *  a card game's numbers of players beside it. */
function FormatRow(p: {
  f: Format;
  activity: ActivityChoice;
  played: PlayedFormats;
  locked: boolean;
  seats: number | null;
  onSeats: (n: number) => void;
  onPick: (c: ActivityChoice) => void;
}) {
  const { f, seats } = p,
    off = f.soon || !ready(f.choice),
    v = formatView(f.choice, p.activity, p.played, seats);
  return (
    <li className="act-format-row">
      <Choice
        className="act-format"
        title={
          <>
            {f.label}
            {v.current && <Badge className="act-format-now">en cours</Badge>}
          </>
        }
        current={v.current}
        help={off && !f.soon ? 'Bientôt dans la V1' : (v.why ?? f.help)}
        disabled={off || p.locked || !!v.why}
        onClick={() => p.onPick(v.choice)}
      />
      {seats !== null && (
        <div className="act-seats">
          <small aria-hidden>Joueurs</small>
          <Segmented
            size="xs"
            wrap
            label={`Nombre de joueurs : ${f.label}`}
            value={String(seats)}
            onChange={n => p.onSeats(Number(n))}
            options={f.seats!.map(n => ({ value: String(n), label: n, disabled: off || p.locked, 'data-seats': n }))}
          />
        </div>
      )}
    </li>
  );
}
