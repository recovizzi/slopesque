// « Durée… » of the strip's « ⋯ » (spec draw-app « Animation : la frise »): one delay for the scope's frames, in
// ms (from the profile's minimum to its maximum, by its step: the model rounds it), or its speed ×0,5 / ×2. Each
// button is one step of the history, a refusal (the animation's length) said by the limit note; the window closes.
import { useState } from 'react';
import { Button, Field, InputGroup, Modal, ModalButtons, TextInput } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { setScopeDelay, setScopeSpeed } from './actions';
import { scopeFrames } from './scope';
import { rangeText } from './selection';

export function DelayWindow({ onClose }: { onClose: () => void }) {
  const store = useEditorStore();
  const doc = useLevelDoc();
  const delay = useEditor(s => s.profile.animation?.delay);
  const frame = useEditor(s => s.frame);
  const frameKeys = useEditor(s => s.frameKeys);
  const scope = useEditor(s => s.scope);
  const ids = scopeFrames(doc, scope, frame, frameKeys);
  const first = doc.timeline?.frames.find(f => f.id === ids[0])?.ms ?? delay?.initial ?? 100;
  const [text, setText] = useState(String(first));
  if (!delay) return null;
  const ms = Number(text.replace(',', '.'));
  const valid = Number.isFinite(ms) && ms >= delay.min && ms <= delay.max;
  const done = (ok: boolean) => ok && onClose();
  const one = ids.length === 1;
  return (
    <Modal
      title={`${one ? 'Durée de l’image' : 'Durée des images'} ${rangeText(doc, ids)}`}
      onClose={onClose}
      tone="glass"
      as="form"
      onSubmit={e => {
        e.preventDefault();
        if (valid) done(setScopeDelay(store, ms));
      }}
    >
      <Field label="Durée de chaque image" error={valid ? null : `De ${delay.min} à ${delay.max} ms`}>
        <InputGroup addon="ms">
          <TextInput
            inputMode="numeric"
            value={text}
            autoFocus
            onFocus={e => e.currentTarget.select()}
            onChange={e => setText(e.currentTarget.value)}
          />
        </InputGroup>
      </Field>
      <ModalButtons>
        <Button variant="ghost" onClick={() => done(setScopeSpeed(store, 0.5))}>
          Vitesse ×0,5
        </Button>
        <Button variant="ghost" onClick={() => done(setScopeSpeed(store, 2))}>
          Vitesse ×2
        </Button>
        <Button type="submit" disabled={!valid}>
          Appliquer
        </Button>
      </ModalButtons>
    </Modal>
  );
}
