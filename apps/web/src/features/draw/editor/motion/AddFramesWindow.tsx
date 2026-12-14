// « Ajouter des images » (spec « Évolution : faire évoluer un calque », scenarios « Trop peu d'images », « Image par
// image », « Plusieurs calques, une durée chacun »): the window of « Faire évoluer » — a length (1 s the first time,
// then the last one written; a click on its unit says it in frames, the value converted: LengthField.tsx) at 10 (the
// first time), 15 or 25 frames per second (then the last one chosen), the « Début » counted, within the strip's limits
// (the window says how many still fit). Open while the store's `ask` is of kind `evolveLength` — every « Faire
// évoluer » but on a strip's selection, on one layer or several: from the current frame, the frames after it reused
// with their own delays, the missing ones added at the end at the rate chosen (a still project becomes an animation of
// them); « Garder ces images »: the evolution on the frames there are, up to the end of the strip — or of kind
// `evolve` (a strip's selection of fewer than 3 frames: the frames inserted after the « Début »; « Garder ces
// images »: the evolution on the selection). One step either way (motion/start.ts).
import { evolveStart, MOTION_FPS } from '@slopesque/draw';
import { useState } from 'react';
import { Button, Field, Modal, ModalButtons, Note, Segmented, Stack } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { frenchNumber, LengthField, lengthBounds, useLength } from './LengthField';
import { answerEvolve, answerEvolveLength, evolvePlan, evolveWords, framesToAdd } from './start';

type Fps = `${(typeof MOTION_FPS)[number]['fps']}`;

const images = (n: number) => `${n} ${n > 1 ? 'images' : 'image'}`;

interface Parts {
  /** « Ajouter des images », or « Faire évoluer » when no frame is added */
  title: string;
  text: string;
  note: string;
  alert: boolean;
  submit: { label: string; disabled: boolean; answer: () => void };
  keep: { disabled: boolean; answer: () => void };
}

export function AddFramesWindow() {
  const store = useEditorStore();
  const ask = useEditor(s => (s.ask?.kind === 'evolve' || s.ask?.kind === 'evolveLength' ? s.ask : null));
  const view = useLevelDoc();
  const profile = useEditor(s => s.profile);
  const length = useLength({ value: 1, unit: 's' });
  const [fps, setFps] = useState<Fps>('10');
  const start = ask?.kind === 'evolveLength' ? evolveStart(view, ask.from, profile) : null;
  if (!ask || !profile.animation || (ask.kind === 'evolveLength' && !start)) return null;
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
  const covers = valid ? length.frames(rate) : rate;
  const close = () => store.getState().set({ ask: null });
  let p: Parts;
  if (ask.kind === 'evolve') {
    const { wanted, fit } = framesToAdd(view, covers, ms, profile);
    p = {
      title: 'Ajouter des images',
      text: `L’évolution ne couvrirait que ${images(ask.covers)}.`,
      note:
        fit === 0
          ? 'Aucune image de plus ne tient dans la frise'
          : fit < wanted
            ? `${images(fit)} ajoutées : la frise n’en tient pas plus`
            : `${images(fit)} ajoutées après le Début`,
      alert: fit < wanted,
      submit: {
        label: 'Ajouter',
        disabled: !valid || fit === 0,
        answer: () => answerEvolve(store, { count: fit, ms }),
      },
      keep: { disabled: false, answer: () => answerEvolve(store, null) },
    };
  } else {
    const at = start!;
    const plan = evolvePlan(view, at, covers, ms, profile);
    const where = at.still ? 'Le dessin devient une animation' : `L’évolution part de l’image ${at.from + 1}`;
    p = {
      title: plan.added ? 'Ajouter des images' : 'Faire évoluer',
      text: `${where}${ask.layers.length > 1 ? `, pour les ${ask.layers.length} calques choisis` : ''}.`,
      note: evolveWords(at, plan),
      alert: plan.count < plan.wanted,
      submit: {
        label: plan.added ? 'Ajouter' : 'Faire évoluer',
        disabled: !valid || plan.count < 2,
        answer: () => answerEvolveLength(store, { count: plan.count, ms }),
      },
      keep: {
        disabled: at.still || at.after < 1,
        answer: () => answerEvolveLength(store, { count: at.after + 1, ms }),
      },
    };
  }
  return (
    <Modal
      title={p.title}
      onClose={close}
      size="sm"
      closeButton
      tone="glass"
      as="form"
      onSubmit={e => {
        e.preventDefault();
        if (!p.submit.disabled) p.submit.answer();
      }}
    >
      <Stack gap={3}>
        <p className="modal-text">{p.text}</p>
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
        <Note tone={p.alert ? 'alert' : undefined} size="sm">
          {p.note}
        </Note>
      </Stack>
      <ModalButtons>
        <Button
          variant="ghost"
          disabled={p.keep.disabled}
          title={p.keep.disabled ? 'Aucune image après le Début' : undefined}
          onClick={p.keep.answer}
        >
          Garder ces images
        </Button>
        <Button type="submit" disabled={p.submit.disabled}>
          {p.submit.label}
        </Button>
      </ModalButtons>
    </Modal>
  );
}
