// The « Envoi dans le chat » block of the Sondage's composer (openspec: add-poll-app): the poll's own duration, its
// minimum of votes (−, the field, +; « sur 6 joueurs »; by default half of the players online) and its secret results.
import { useId } from 'react';
import { POLL_DURATIONS } from '@slopesque/shared';
import { Checkbox, Field, IconButton, Note, Select, TextInput } from '../../../design';
import { fmtDuration } from '../model';
import { asDuration, type SendSettings } from './send';

const DURATIONS = POLL_DURATIONS.map(v => ({ value: v, label: fmtDuration(v) }));

interface SendSettingsProps {
  value: SendSettings;
  onChange: (v: Partial<SendSettings>) => void;
  /** The minimum it will be sent with (the one chosen, else the default one). */
  min: number;
  /** The room's members active within the week (the most the minimum can be) and the players online (the default's half). */
  members: number;
  online: number;
}

export function SendSettingsBlock({ value, onChange, min, members, online }: SendSettingsProps) {
  const title = useId();
  const setMin = (n: number) => onChange({ min: Math.max(1, Math.min(members, n)) });
  return (
    <section className="poll-send" aria-labelledby={title}>
      <h2 id={title} className="poll-send-title">
        Envoi dans le chat
      </h2>
      <div className="poll-send-grid">
        <Field label="Durée">
          <Select
            data-poll="seconds"
            value={value.seconds}
            options={DURATIONS}
            onChange={v => onChange({ seconds: asDuration(Number(v)) })}
          />
        </Field>
        <Field
          as="div"
          label="Minimum de votes"
          help={`Par défaut : la moitié des ${online} joueur${online > 1 ? 's' : ''} en ligne. En dessous, le sondage n'est pas validé ; il reste ouvert jusqu'à la fin du temps ou jusqu'à ce que tous les joueurs attendus aient répondu.`}
        >
          <div className="poll-min">
            <IconButton
              icon="minus"
              label="Un vote de moins"
              size="sm"
              disabled={min <= 1}
              onClick={() => setMin(min - 1)}
            />
            <TextInput
              className="poll-min-input"
              data-poll="min"
              type="number"
              inputMode="numeric"
              aria-label="Minimum de votes"
              min={1}
              max={members}
              value={min}
              onChange={e => (e.target.value === '' ? onChange({ min: null }) : setMin(Math.round(+e.target.value)))}
            />
            <IconButton
              icon="plus"
              label="Un vote de plus"
              size="sm"
              disabled={min >= members}
              onClick={() => setMin(min + 1)}
            />
            <span className="poll-min-of">{`sur ${members} joueur${members > 1 ? 's' : ''}`}</span>
          </div>
        </Field>
      </div>
      <Checkbox label="Résultats secrets" checked={value.secret} onChange={secret => onChange({ secret })} />
      <Note>
        {value.secret ? 'Personne ne voit qui a répondu quoi.' : "Survoler un résultat montre qui l'a donné."}
      </Note>
    </section>
  );
}
