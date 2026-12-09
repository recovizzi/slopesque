// Partie (the host): the Demi-disque's topic and ends, its voting mode, its answer time. A change made during a round
// waits for its end (the server says so: « pending »). The other players read them in app/settings/GameInfo.tsx.
import { useState } from 'react';
import { Disk } from '@slopesque/engines';
import { DISK_MODE_NAMES, type Intent } from '@slopesque/shared';
import { request } from '../../app/net';
import { Button, Field, Note, Select, Stack, TextInput } from '../../design';
import { useInRoom } from '../../app/session';

export function DiskSettings() {
  const d = useInRoom().disk,
    r = { ...d.rules, ...d.pending };
  const [form, setForm] = useState({ topic: r.topic, left: r.left, right: r.right });
  const [note, setNote] = useState<{ text: string; failed: boolean } | null>(null);
  const save = async (changes: Intent<'disk:set-rules'>) => {
    const x = await request('disk:set-rules', changes);
    if (!x.ok) setNote({ text: x.error, failed: true });
    else setNote(x.value === 'pending' ? { text: 'Appliqué à la fin du placement en cours.', failed: false } : null);
  };
  const text = (k: keyof typeof form, max: number) => ({
    name: k,
    value: form[k],
    maxLength: max,
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }),
  });
  return (
    <>
      <form
        onSubmit={e => {
          e.preventDefault();
          void save(form);
        }}
      >
        <Field label="Sujet">
          <TextInput {...text('topic', 60)} />
        </Field>
        <Stack dir="row">
          <Field label="Extrémité gauche">
            <TextInput {...text('left', 40)} />
          </Field>
          <Field label="Extrémité droite">
            <TextInput {...text('right', 40)} />
          </Field>
        </Stack>
        <Button type="submit">Enregistrer</Button>
      </form>
      <Field label="Mode de scrutin">
        <Select
          value={r.mode}
          onChange={v => {
            if (v === 'ray' || v === 'amphi') void save({ mode: v });
          }}
          options={[
            { value: 'ray', label: DISK_MODE_NAMES.ray },
            { value: 'amphi', label: DISK_MODE_NAMES.amphi },
          ]}
        />
      </Field>
      <Note>
        {r.mode === 'amphi'
          ? `L'hôte choisit une colonne de sièges (${Disk.COLS}), chaque candidat un siège libre ; perfect dans la colonne, sinon des points selon l'écart.`
          : "Chacun place un rayon où il veut ; points selon l'angle qui le sépare de celui de l'hôte."}
      </Note>
      <Field label="Temps de réponse">
        <Select
          value={r.roundSeconds}
          onChange={v => {
            const roundSeconds = Disk.ROUND_SECONDS.find(s => s === Number(v));
            if (roundSeconds) void save({ roundSeconds });
          }}
          options={Disk.ROUND_SECONDS.map(v => ({ value: v, label: `${v} secondes` }))}
        />
      </Field>
      {note && <Note tone={note.failed ? 'alert' : 'pending'}>{note.text}</Note>}
    </>
  );
}
