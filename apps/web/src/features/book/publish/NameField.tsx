// The name of the address (book-publish « Choisir le nom de l'adresse »; F-145j, TS-PUB-03): `<domaine des livres>/`
// before a field filled with the title's slug, « Qui connaît l'adresse peut lire le livre. » under it, and the verdict
// as it is typed — the folded name when it differs from what was typed, then « Libre », « Déjà pris par un livre en
// ligne », « Au moins 4 caractères… », « Ce nom est réservé. », « 60 caractères au plus. ». What was typed is folded
// in the field when it is left. « Publier de nouveau » keeps the former name read only while it is free.
import { useState } from 'react';
import { Field, Icon, InputGroup, Note, Stack, TextInput } from '../../../design';
import type { NameCheck } from './useNameCheck';
import { NAME_CHECKING, NAME_FREE, NAME_WORDS, PUBLIC_WORDS } from './words';

export interface NameFieldProps {
  domain: string;
  typed: string;
  onType(typed: string): void;
  check: NameCheck;
  /** The former name, read only while it is free (« Publier de nouveau »). */
  fixed?: boolean;
  disabled?: boolean;
}

function verdict(check: NameCheck): { text: string; tone: 'note' | 'ok' | 'danger' } {
  if (check.kind === 'checking') return { text: NAME_CHECKING, tone: 'note' };
  if (check.kind === 'free') return { text: NAME_FREE, tone: 'ok' };
  if (check.kind === 'unknown') return { text: check.message, tone: 'note' };
  return { text: NAME_WORDS[check.reason], tone: 'danger' };
}

export function NameField({ domain, typed, onType, check, fixed = false, disabled = false }: NameFieldProps) {
  const [touched, setTouched] = useState(false);
  const editable = !fixed || touched || check.kind === 'refused';
  const said = verdict(check);
  const folded = check.name !== typed.trim() && check.name !== '';
  return (
    <Stack gap={2} className="mph-pub-name">
      <Field label="Adresse" as="div" help={PUBLIC_WORDS}>
        <InputGroup
          addon={`${domain}/`}
          icon="link"
          tone={check.kind === 'free' ? 'ok' : check.kind === 'refused' ? 'danger' : 'neutral'}
        >
          <TextInput
            value={typed}
            readOnly={!editable}
            disabled={disabled}
            aria-label="Nom de l’adresse"
            maxLength={200}
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            onChange={e => {
              setTouched(true);
              onType(e.target.value);
            }}
            onBlur={() => folded && onType(check.name)}
          />
        </InputGroup>
      </Field>
      <div role="status" className="mph-pub-verdict">
        <Note tone={said.tone} as="div">
          <Stack as="span" dir="row" gap={1} align="center">
            {check.kind === 'free' && <Icon name="check" size={12} />}
            {folded && <b>{check.name} ·</b>}
            {said.text}
          </Stack>
        </Note>
      </div>
    </Stack>
  );
}
