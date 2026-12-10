// « Enchaîner une évolution » (spec « Évolution : enchaîner »): open while the store's `ask` is of kind `chain`, it
// asks the length of the new passage after the « Fin » — in frames (the passage before's by default) or, a click on its
// unit, in seconds (LengthField.tsx) —, at the evolution's rate, recalled and not changed here (the « Fin » frame's
// delay, the one the frames it adds take: 100 ms, « 10 images/s »), and says which frames that is, how many are added
// at the end of the strip, or how many still fit; « Enchaîner » chains it (motion/chain.ts).
import { chainRoom, chainStart, frameRate } from '@slopesque/draw';
import { Button, Modal, ModalButtons, Note, Stack } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { answerChain } from './chain';
import { LengthField, lengthBounds, useLength } from './LengthField';

const images = (n: number) => `${n} ${n > 1 ? 'images' : 'image'}`;

/** What the count does: the frames it covers (1-based), and how many of them are added. */
export function chainWords(end: number, count: number, after: number): string {
  const added = Math.max(0, count - after);
  const span = `Images ${end + 1} → ${end + 1 + count}`;
  return added ? `${span} : ${images(added)} ajoutée${added > 1 ? 's' : ''} à la fin de la frise` : span;
}

interface ChainFormProps {
  proposed: number;
  end: number;
  after: number;
  room: number;
  /** The evolution's rate (frames per second). */
  fps: number;
}

function ChainForm({ proposed, end, after, room, fps }: ChainFormProps) {
  const store = useEditorStore();
  const length = useLength({ value: Math.min(proposed, Math.max(1, room)), unit: 'frames' });
  const limits = { min: 1, max: Math.max(1, room) };
  const count = length.frames(fps);
  const valid =
    (length.unit === 's' || Number.isInteger(length.value)) && Number.isInteger(count) && count >= 1 && count <= room;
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
        <LengthField
          label="Longueur du passage"
          length={length}
          fps={fps}
          limits={limits}
          error={valid || room < 1 ? null : lengthBounds(length.unit, fps, limits)}
        />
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
  const ask = useEditor(s => (s.ask?.kind === 'chain' ? s.ask : null));
  const view = useLevelDoc();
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
      fps={frameRate(start.ms)}
    />
  );
}
