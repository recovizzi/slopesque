// ?kit: Field around a TextInput or a Select — with a help, with an error, mono; a UnitInput (seconds ⇄ frames, its
// rate beside it).
import { useState } from 'react';
import { Field, InputGroup, Select, TextInput, UnitInput } from '../../../design';

export const title = 'Field, TextInput, InputGroup, UnitInput, Select';
export const order = 10;

const NAME = 'Durée de l’évolution';
const UNITS = [
  { value: 's', label: 's' },
  { value: 'frames', label: 'images' },
] as const;
type Unit = (typeof UNITS)[number]['value'];

/** A length in seconds or frames at 10 per second: the unit's click converts it. */
function Length() {
  const [unit, setUnit] = useState<Unit>('s'),
    [text, setText] = useState('2');
  const n = Number(text.replace(',', '.')) || 0;
  return (
    <Field as="div" label="Durée de l’évolution">
      <UnitInput
        inputMode="decimal"
        aria-label={NAME}
        value={text}
        onChange={setText}
        units={UNITS}
        unit={unit}
        onUnit={u => {
          setText(u === 'frames' ? String(Math.round(n * 10)) : String(n / 10).replace('.', ','));
          setUnit(u);
        }}
        aside="10 images/s"
      />
    </Field>
  );
}

const THEMES = [
  { value: 'auto', label: 'Système' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

export default function Fields() {
  const [theme, setTheme] = useState('auto'),
    [name, setName] = useState('Léa');
  return (
    <div className="kit-col">
      <Field label="Pseudo">
        <TextInput value={name} maxLength={20} onChange={e => setName(e.target.value)} />
      </Field>
      <Field as="div" label="Serveur" help="L'adresse du serveur de ton groupe.">
        <TextInput placeholder="http://localhost:23100" />
      </Field>
      <Field as="div" label="Clé du salon" error="Une clé a la forme XXXX-XXXX.">
        <TextInput mono placeholder="XXXX-XXXX" />
      </Field>
      <Field as="div" label="Adresse, préfixe soudé">
        <InputGroup addon="https" tone="ok" icon="lock" addonTitle="Connexion chiffrée (https)">
          <TextInput placeholder="fr.wikipedia.org" />
        </InputGroup>
        <InputGroup addon="http" addonTitle="Connexion non chiffrée (http)">
          <TextInput placeholder="exemple.test" />
        </InputGroup>
        <InputGroup addon="" tone="ok" icon="lock" addonLabel="Connexion sécurisée (https)">
          <TextInput placeholder="cadenas seul, vert" />
        </InputGroup>
        <InputGroup addon="" tone="danger" icon="unlock" addonLabel="Connexion non sécurisée (http)">
          <TextInput placeholder="cadenas ouvert, rouge" />
        </InputGroup>
      </Field>
      <Length />
      <Field label="Thème">
        <Select value={theme} onChange={setTheme} options={THEMES} />
      </Field>
    </div>
  );
}
