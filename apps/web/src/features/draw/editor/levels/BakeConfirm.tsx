// The confirmation of a bake (levels/bake.ts; spec « Composition : mixer et figer »): « Mixer en une animation ? »,
// « Figer en images ? »…, what happens, the frames and the estimated weight (« 24 images, ≈ 6,2 Mo »), « Annuler »
// (the focus on it: the safe choice) then the action — a window on the glass, open while the store's `ask` of kind
// `bake` waits.
import { Button, Modal, ModalButtons, Stack } from '../../../../design';
import { useEditor } from '../store/context';
import type { EditorAsk } from '../store/state';

function BakeWindow({ ask }: { ask: Extract<EditorAsk, { kind: 'bake' }> }) {
  return (
    <Modal
      title={ask.title}
      role="alertdialog"
      onClose={() => ask.answer(false)}
      size="sm"
      tone="glass"
      as="form"
      onSubmit={e => {
        e.preventDefault();
        ask.answer(true);
      }}
    >
      <Stack gap={2}>
        <p className="modal-text">{ask.text}</p>
        <p className="modal-text">
          <b>{ask.figures}</b>
        </p>
      </Stack>
      <ModalButtons>
        <Button variant="ghost" autoFocus onClick={() => ask.answer(false)}>
          Annuler
        </Button>
        <Button type="submit">{ask.confirm}</Button>
      </ModalButtons>
    </Modal>
  );
}

export function BakeHost() {
  const ask = useEditor(s => (s.ask?.kind === 'bake' ? s.ask : null));
  return ask ? <BakeWindow ask={ask} /> : null;
}
