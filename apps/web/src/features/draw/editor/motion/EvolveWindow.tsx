// « Faire évoluer » (spec « Évolution : faire évoluer un calque »; proposal decisions 28 and 29): open while the
// store's `ask` is of kind `evolveLength` — each time « Faire évoluer » is asked without a strip's selection of several
// frames, on one layer or several —, it asks the evolution's length from the current frame, the « Début » counted: in
// seconds or, a click on its unit, in frames (LengthField.tsx), at the rate of that frame (a still project: the
// profile's first delay, « 10 images/s »), opening on the last length asked (1 s the first time). It says which frames
// that is and how many are added at the end of the strip (only what runs past it), or that none fits; « Faire
// évoluer » makes it (motion/start.ts).
import { evolveRoom, evolveStart, frameRate, lengthFrames, type EvolveStart, type LengthUnit } from '@slopesque/draw';
import { Button, Modal, ModalButtons, Note, Stack } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { LengthField, lengthBounds, useLength } from './LengthField';
import { answerEvolveLength } from './start';

const images = (n: number) => `${n} ${n > 1 ? 'images' : 'image'}`;

/** What the length does: the frames it covers (1-based), and how many of them are added. */
function evolveWords(start: EvolveStart, count: number): string {
  const span = `Images ${start.from + 1} → ${start.from + count}`;
  if (start.still) return `${span} : le dessin devient une animation`;
  const added = Math.max(0, count - 1 - start.after);
  return added ? `${span} : ${images(added)} ajoutée${added > 1 ? 's' : ''} à la fin de la frise` : span;
}

interface EvolveFormProps {
  start: EvolveStart;
  room: number;
  /** The evolution's rate (frames per second). */
  fps: number;
  initial: { value: number; unit: LengthUnit };
  /** How many layers evolve together. */
  layers: number;
}

function EvolveForm({ start, room, fps, initial, layers }: EvolveFormProps) {
  const store = useEditorStore();
  const length = useLength(initial);
  const limits = { min: 2, max: Math.max(2, room) };
  const count = length.frames(fps);
  const valid =
    (length.unit === 's' || Number.isInteger(length.value)) && Number.isInteger(count) && count >= 2 && count <= room;
  const close = () => answerEvolveLength(store, null);
  const where = start.still ? 'Le dessin devient une animation' : `L’évolution part de l’image ${start.from + 1}`;
  return (
    <Modal
      title="Faire évoluer"
      onClose={close}
      size="sm"
      closeButton
      tone="glass"
      as="form"
      onSubmit={e => {
        e.preventDefault();
        if (valid) answerEvolveLength(store, { count, length: { value: length.value, unit: length.unit } });
      }}
    >
      <Stack gap={3}>
        <p className="modal-text">
          {where}
          {layers > 1 ? `, pour les ${layers} calques choisis.` : '.'}
        </p>
        <LengthField
          label="Durée de l’évolution"
          length={length}
          fps={fps}
          limits={limits}
          error={valid || room < 2 ? null : lengthBounds(length.unit, fps, limits)}
        />
        {(room < 2 || valid) && (
          <Note tone={room < 2 ? 'alert' : undefined} size="sm">
            {room < 2 ? 'Aucune image de plus ne tient dans la frise' : evolveWords(start, count)}
          </Note>
        )}
      </Stack>
      <ModalButtons>
        <Button variant="ghost" onClick={close}>
          Annuler
        </Button>
        <Button type="submit" disabled={!valid}>
          Faire évoluer
        </Button>
      </ModalButtons>
    </Modal>
  );
}

export function EvolveWindow() {
  const ask = useEditor(s => (s.ask?.kind === 'evolveLength' ? s.ask : null));
  const last = useEditor(s => s.lastLength);
  const view = useLevelDoc();
  const profile = useEditor(s => s.profile);
  const start = ask && evolveStart(view, ask.from, profile);
  if (!ask || !start) return null;
  const room = evolveRoom(view, start, profile);
  const fps = frameRate(start.ms);
  const wanted = last ?? { value: 1, unit: 's' as const };
  const fits = room < 2 || lengthFrames(wanted.value, wanted.unit, fps) <= room;
  return (
    <EvolveForm
      key={`${ask.layers.join()}:${ask.from ?? ''}`}
      start={start}
      room={room}
      fps={fps}
      initial={fits ? wanted : { value: room, unit: 'frames' }}
      layers={ask.layers.length}
    />
  );
}
