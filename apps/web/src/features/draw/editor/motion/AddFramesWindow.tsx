// « Ajouter des images » (spec « Évolution : faire évoluer un calque », scenario « Trop peu d'images »): « Faire
// évoluer » on fewer than 3 frames asks for frames first — a length (1 s by default) at 10 (the default), 15 or 25
// frames per second, inserted after the « Début », the « Fin » on the last of them, within the strip's limits (the
// window says how many still fit) — or « Garder ces images » (the evolution on the frames it had, when there is one
// after the « Début »). One step either way (motion/start.ts); open while the store's `evolveAsk` is set.
import { MOTION_FPS } from '@slopesque/draw';
import { useState } from 'react';
import { Button, Field, InputGroup, Modal, ModalButtons, Note, Segmented, Stack, TextInput } from '../../../../design';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { answerEvolve, framesToAdd } from './start';

type Fps = `${(typeof MOTION_FPS)[number]['fps']}`;

const images = (n: number) => `${n} ${n > 1 ? 'images' : 'image'}`;

export function AddFramesWindow() {
  const store = useEditorStore();
  const ask = useEditor(s => s.evolveAsk);
  const view = useDoc();
  const profile = useEditor(s => s.profile);
  const [text, setText] = useState('1');
  const [fps, setFps] = useState<Fps>('10');
  if (!ask || !profile.animation) return null;
  const ms = MOTION_FPS.find(f => `${f.fps}` === fps)?.ms ?? 100;
  const seconds = Number(text.replace(',', '.'));
  const longest = profile.animation.ms / 1000;
  const valid = Number.isFinite(seconds) && seconds > 0 && seconds <= longest;
  const { wanted, fit } = framesToAdd(view, valid ? seconds : 1, ms, profile);
  const close = () => store.setState({ evolveAsk: null });
  return (
    <Modal
      title="Ajouter des images"
      onClose={close}
      size="sm"
      closeButton
      tone="glass"
      as="form"
      onSubmit={e => {
        e.preventDefault();
        if (valid && fit > 0) answerEvolve(store, { count: fit, ms });
      }}
    >
      <Stack gap={3}>
        <p className="modal-text">L’évolution ne couvrirait que {images(ask.covers)}.</p>
        <Field label="Durée de l’évolution" error={valid ? null : `De 0,1 à ${longest} s`}>
          <InputGroup addon="s">
            <TextInput
              inputMode="decimal"
              value={text}
              autoFocus
              onFocus={e => e.currentTarget.select()}
              onChange={e => setText(e.currentTarget.value)}
            />
          </InputGroup>
        </Field>
        <Segmented
          label="Images par seconde"
          value={fps}
          onChange={setFps}
          options={MOTION_FPS.map(f => ({ value: `${f.fps}` as Fps, label: `${f.fps} images par seconde` }))}
          wrap
        />
        <Note tone={fit < wanted ? 'alert' : undefined} size="sm">
          {fit === 0
            ? 'Aucune image de plus ne tient dans la frise'
            : fit < wanted
              ? `${images(fit)} ajoutées : la frise n’en tient pas plus`
              : `${images(fit)} ajoutées après le Début`}
        </Note>
      </Stack>
      <ModalButtons>
        <Button
          variant="ghost"
          disabled={!ask.to}
          title={ask.to ? undefined : 'Aucune image après le Début'}
          onClick={() => answerEvolve(store, null)}
        >
          Garder ces images
        </Button>
        <Button type="submit" disabled={!valid || fit === 0}>
          Ajouter
        </Button>
      </ModalButtons>
    </Modal>
  );
}
