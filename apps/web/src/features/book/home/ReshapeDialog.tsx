// « Dupliquer vers un autre format » (openspec add-book-app, « Dupliquer vers un autre format »): the format of the
// copy among the two others (the book's own marked current); its pages put in proportion and marked « à vérifier »,
// the book itself unchanged.
import { SHAPES, type BookShape } from '@slopesque/book';
import { useState } from 'react';
import { Button, Modal, ModalButtons } from '../../../design';
import { FormatTiles } from './FormatTiles';

export interface ReshapeDialogProps {
  title: string;
  shape: BookShape;
  busy?: boolean;
  onReshape: (shape: BookShape) => void;
  onCancel: () => void;
}

export function ReshapeDialog({ title, shape, busy, onReshape, onCancel }: ReshapeDialogProps) {
  const [to, setTo] = useState<BookShape>(() => SHAPES.find(s => s !== shape) ?? shape);
  return (
    <Modal
      title="Dupliquer vers un autre format"
      as="form"
      size="md"
      onClose={onCancel}
      onSubmit={e => {
        e.preventDefault();
        if (!busy && to !== shape) onReshape(to);
      }}
    >
      <p className="modal-text">
        Une copie de <b>{title}</b> au format choisi : chaque page est remise en proportion et marquée « à vérifier ».
        Le livre d’origine ne change pas.
      </p>
      <FormatTiles value={to} onChange={setTo} current={shape} />
      <ModalButtons>
        <Button variant="ghost" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" busy={busy} busyText="Duplication…" disabled={to === shape}>
          Dupliquer
        </Button>
      </ModalButtons>
    </Modal>
  );
}
