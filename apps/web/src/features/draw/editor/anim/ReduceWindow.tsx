// The reduction window (spec draw-app « Animation : importer un GIF »): an animation past the limits, its figures
// before and after (« 212 images, 640 × 360 → 150 images, 640 × 360 »), two choices — reduce the size (checked), keep
// one frame in two —, the cut that completes them said; « Image fixe (la première) » takes the file's first picture.
// The editor shows it for a paste or a drop (ReductionHost), the app's creation window for a new project.
import { useState } from 'react';
import { Button, Checkbox, Modal, ModalButtons, Note, Stack } from '../../../../design';
import { planOf, reductionLine, type ReductionAnswer, type Refused } from './reduction';

export interface ReduceWindowProps {
  admission: Refused;
  onAnswer(a: ReductionAnswer): void;
}

const seconds = (ms: number) => `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`;

export function ReduceWindow({ admission, onAnswer }: ReduceWindowProps) {
  const [resize, setResize] = useState(true);
  const [alternate, setAlternate] = useState(false);
  const plan = planOf(admission, resize, alternate);
  return (
    <Modal
      title="Animation trop grande"
      onClose={() => onAnswer(null)}
      size="sm"
      closeButton
      tone="glass"
      as="form"
      onSubmit={e => {
        e.preventDefault();
        onAnswer({ plan });
      }}
    >
      <Stack gap={3}>
        <p className="modal-text">{reductionLine(admission.figures, plan.figures)}</p>
        <Checkbox label="Réduire la taille" checked={resize} onChange={setResize} />
        <Checkbox label="Garder une image sur deux" checked={alternate} onChange={setAlternate} />
        {plan.cut !== null && (
          <Note tone="alert" size="sm">
            {`Coupée après ${plan.cut} images (${seconds(plan.figures.ms)})`}
          </Note>
        )}
      </Stack>
      <ModalButtons>
        <Button variant="ghost" onClick={() => onAnswer({ still: true })}>
          Image fixe (la première)
        </Button>
        <Button type="submit">Importer</Button>
      </ModalButtons>
    </Modal>
  );
}
