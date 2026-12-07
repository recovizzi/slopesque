// The server's address, where a player needs it before anything else (the first launch, a server that doesn't answer):
// typed, checked (lib/server.ts), kept on the device. The Extension tab and the offline page show this same field.
import { useState } from 'react';
import { useStore } from '../../app/store';
import { Button, cls, Field, Stack, TextInput } from '../../design';
import { DEFAULT_SERVER } from '../../lib/device';
import { checkServer, serverBase } from '../../lib/server';

export function ServerField({ onSaved, onPage }: { onSaved?: () => void; onPage?: boolean }) {
  const device = useStore(s => s.device),
    setDevice = useStore(s => s.setDevice);
  const [v, setV] = useState(device.server || DEFAULT_SERVER),
    [state, setState] = useState<'' | 'checking' | 'ok' | 'down'>('');
  const save = async () => {
    const server = serverBase(v);
    if (!/^https?:\/\/[^\s]+$/.test(server)) return setState('down');
    setDevice({ server });
    setState('checking');
    const r = await checkServer(server);
    setState(r);
    if (r === 'ok') onSaved?.();
  };
  return (
    <Field
      as="div"
      className={cls('server-field', onPage && 'on-page')}
      label="Serveur"
      error={state === 'down' && `Aucune réponse de ${v.trim()} : vérifie l'adresse (et le port).`}
      help={
        state === 'ok'
          ? 'Serveur joignable ✓'
          : "L'adresse du serveur de ton groupe (demande-la à celui qui l'héberge)."
      }
    >
      <Stack
        as="form"
        className="server-form"
        onSubmit={e => {
          e.preventDefault();
          void save();
        }}
      >
        <TextInput
          className="server-input"
          name="server"
          value={v}
          onChange={e => {
            setV(e.target.value);
            setState('');
          }}
          spellCheck={false}
          autoComplete="off"
          inputMode="url"
          placeholder="http://localhost:23100"
        />
        <Button type="submit" variant="ghost" size="sm" className="server-check" disabled={state === 'checking'}>
          {state === 'checking' ? 'Vérification…' : 'Vérifier'}
        </Button>
      </Stack>
    </Field>
  );
}
