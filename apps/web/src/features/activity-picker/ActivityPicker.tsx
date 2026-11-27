// The /activity window (openspec: chat-activity, Commandes du chat): every kind of activity with a small picture, then
// (where there is one) its exact format. The host launches it at once; another player proposes it to a vote. An
// activity the V1 can't play yet is shown greyed (« bientôt »).
import type { ActivityChoice } from '@slopesque/shared';
import { Badge, Button, Choice, cls, Icon, Modal, Note, Stack } from '../../design';
import { ActivityArt } from './ActivityArt';
import { howText, kindOf, kindOff, KINDS, ready, type Kind } from './kinds';

interface ActivityPickerProps {
  /** The kind whose formats are shown, or null: every kind. */
  kind: string | null;
  current: string;
  host: boolean;
  /** A vote is already running in the chat. */
  busy: boolean;
  onKind: (k: string | null) => void;
  onPick: (c: ActivityChoice) => void;
  onClose: () => void;
}

export function ActivityPicker({ kind, current, host, busy, onKind, onPick, onClose }: ActivityPickerProps) {
  const k = KINDS.find(x => x.id === kind);
  return (
    <Modal title="Changer d'activité" className="act-picker" size="lg" closeButton onClose={onClose}>
      <Note className={cls('act-how', !host && busy && 'is-busy')}>
        {!host && <Icon name="vote" />}
        {howText(host, busy)}
      </Note>
      {k?.formats ? (
        <Formats k={k} locked={!host && busy} onBack={() => onKind(null)} onPick={onPick} />
      ) : (
        <ul className="act-grid">
          {KINDS.map(x => {
            const off = kindOff(x),
              on = kindOf(current) === x.id;
            return (
              <li key={x.id}>
                <Choice
                  layout="tile"
                  className="act-tile"
                  current={on}
                  media={<ActivityArt kind={x.id} />}
                  title={x.name}
                  help={off ? 'Bientôt dans la V1' : x.help}
                  disabled={(!host && busy) || (!!x.choice && off)}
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

/** A kind's formats (the Demi-disque's modes, the card games…), and the way back to every kind. */
function Formats({
  k,
  locked,
  onBack,
  onPick,
}: {
  k: Kind;
  locked: boolean;
  onBack: () => void;
  onPick: (c: ActivityChoice) => void;
}) {
  return (
    <>
      <Button variant="ghost" size="sm" className="act-back" onClick={onBack}>
        ← Toutes les activités
      </Button>
      <div className="act-kind-head">
        <ActivityArt kind={k.id} />
        <div>
          <b>{k.name}</b>
          <small>
            {k.id === 'cards' ? 'Choisis le jeu ; le nombre de joueurs se règle dans Partie' : 'Choisis le format'}
          </small>
        </div>
      </div>
      <Stack as="ul" gap={3} className="act-formats">
        {k.formats!.map(f => {
          const off = f.soon || !ready(f.choice);
          return (
            <li key={f.label}>
              <Choice
                className="act-format"
                title={f.label}
                help={off && !f.soon ? 'Bientôt dans la V1' : f.help}
                disabled={off || locked}
                onClick={() => onPick(f.choice)}
              />
            </li>
          );
        })}
      </Stack>
    </>
  );
}
