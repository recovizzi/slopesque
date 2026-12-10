// « Ajouter des images » (spec « Évolution : faire évoluer un calque », scenario « Trop peu d'images », « Image par
// image »): « Faire évoluer » on fewer than 3 frames asks for frames first — a length (1 s by default; a click on its
// unit says it in frames, the value converted: LengthField.tsx) at 10 (the default), 15 or 25 frames per second, the
// « Début » counted, inserted after the « Début », the « Fin » on the last of them, within the strip's limits (the
// window says how many still fit) — or « Garder ces images » (the evolution on the frames it had, when there is one
// after the « Début »). One step either way (motion/start.ts); open while the store's `ask` is of kind `evolve`.
import { MOTION_FPS } from '@slopesque/draw';
import { useState } from 'react';
import { Button, Field, Modal, ModalButtons, Note, Segmented, Stack } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { frenchNumber, LengthField, lengthBounds, useLength } from './LengthField';
import { answerEvolve, framesToAdd } from './start';

type Fps = `${(typeof MOTION_FPS)[number]['fps']}`;

const images = (n: number) => `${n} ${n > 1 ? 'images' : 'image'}`;

export function AddFramesWindow() {
  const store = useEditorStore();
  const ask = useEditor(s => (s.ask?.kind === 'evolve' ? s.ask : null));
  const view = useLevelDoc();
  const profile = useEditor(s => s.profile);
  const length = useLength({ value: 1, unit: 's' });
  const [fps, setFps] = useState<Fps>('10');
  if (!ask || !profile.animation) return null;
  const rate = Number(fps);
  const ms = MOTION_FPS.find(f => `${f.fps}` === fps)?.ms ?? 100;
  const longest = profile.animation.ms / 1000;
  // the frames the evolution covers, the « Début » counted: 2 at least (one added), at most the timeline's length
  const limits = { min: 2, max: Math.floor(longest * rate) };
  const v = length.value;
  const valid =
    length.unit === 's'
      ? Number.isFinite(v) && v > 0 && v <= longest
      : Number.isInteger(v) && v >= limits.min && v <= limits.max;
  const { wanted, fit } = framesToAdd(view, valid ? length.frames(rate) : rate, ms, profile);
  const close = () => store.getState().set({ ask: null });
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
        <LengthField
          label="Durée de l’évolution"
          length={length}
          fps={rate}
          limits={limits}
          error={
            valid
              ? null
              : length.unit === 's'
                ? `De 0,1 à ${frenchNumber(longest)} s`
                : lengthBounds('frames', rate, limits)
          }
        />
        <Field as="div" label="Images par seconde">
          <Segmented
            label="Images par seconde"
            fill
            value={fps}
            onChange={setFps}
            options={MOTION_FPS.map(f => ({
              value: `${f.fps}` as Fps,
              label: `${f.fps}`,
              name: `${f.fps} images par seconde`,
            }))}
          />
        </Field>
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
