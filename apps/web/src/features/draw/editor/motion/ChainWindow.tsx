// « Enchaîner une évolution » (spec « Évolution : enchaîner »): open while the store's `chainAsk` is set, it asks how
// many frames the new passage covers after the « Fin » (the passage before's by default) and says which frames that
// is, how many are added at the end of the strip, or how many still fit; « Enchaîner » chains it (motion/chain.ts).
import { chainRoom, chainStart } from '@slopesque/draw';
import { useState } from 'react';
import { Button, Field, Modal, ModalButtons, Note, Stack, TextInput } from '../../../../design';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { answerChain } from './chain';

const images = (n: number) => `${n} ${n > 1 ? 'images' : 'image'}`;

/** What the count does: the frames it covers (1-based), and how many of them are added. */
export function chainWords(end: number, count: number, after: number): string {
  const added = Math.max(0, count - after);
  const span = `Images ${end + 1} → ${end + 1 + count}`;
  return added ? `${span} : ${images(added)} ajoutée${added > 1 ? 's' : ''} à la fin de la frise` : span;
}

function ChainForm({ proposed, end, after, room }: { proposed: number; end: number; after: number; room: number }) {
  const store = useEditorStore();
  const [text, setText] = useState(String(Math.min(proposed, Math.max(1, room))));
  const count = Number(text);
  const valid = Number.isInteger(count) && count >= 1 && count <= room;
  const close = () => answerChain(store, null);
  return (
    <Modal
      title="Enchaîner une évolution"
      onClose={close}
      size="sm"
      closeButton
      tone="glass"
      as="form"
      onSubmit={e => {
        e.preventDefault();
        if (valid) answerChain(store, count);
      }}
    >
      <Stack gap={3}>
        <p className="modal-text">Un nouveau passage part de la Fin.</p>
        <Field label="Nombre d’images" error={valid || room < 1 ? null : `De 1 à ${room}`}>
          <TextInput
            inputMode="numeric"
            value={text}
            autoFocus
            onFocus={e => e.currentTarget.select()}
            onChange={e => setText(e.currentTarget.value)}
          />
        </Field>
        <Note tone={room < 1 ? 'alert' : undefined} size="sm">
          {room < 1 ? 'Aucune image de plus ne tient dans la frise' : chainWords(end, valid ? count : proposed, after)}
        </Note>
      </Stack>
      <ModalButtons>
        <Button variant="ghost" onClick={close}>
          Annuler
        </Button>
        <Button type="submit" disabled={!valid}>
          Enchaîner
        </Button>
      </ModalButtons>
    </Modal>
  );
}

export function ChainWindow() {
  const ask = useEditor(s => s.chainAsk);
  const view = useDoc();
  const profile = useEditor(s => s.profile);
  const start = ask && chainStart(view, ask.layer);
  if (!ask || !start) return null;
  return (
    <ChainForm
      key={ask.layer}
      proposed={start.proposed}
      end={start.end}
      after={start.after}
      room={chainRoom(view, start, profile)}
    />
  );
}
