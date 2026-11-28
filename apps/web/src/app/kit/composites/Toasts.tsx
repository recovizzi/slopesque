// ?kit: Toast (neutral, ok, danger: role status or alert) as they look, still; then a stage whose actions are its
// bottom band (data-toast-floor): its buttons push toasts, which stand above the actions for 3 s (the box is the
// containing block of its own Toaster, so the page's other floors are not its anchors).
import { useState } from 'react';
import { Button, StageHead, StageLayout, Toast, Toaster, type ToastItem } from '../../../design';

export const title = 'Toast, Toaster';
export const order = 92;

const nothing = () => undefined;

export default function Toasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const push = (tone: ToastItem['tone'], message: string) =>
    setToasts(t => [...t, { id: `${Date.now()}-${t.length}`, tone, message }]);
  return (
    <>
      <div className="kit-col">
        <Toast duration={0} onClose={nothing}>
          Le serveur redémarre : reconnexion dans un instant.
        </Toast>
        <Toast tone="ok" duration={0} onClose={nothing}>
          Photo enregistrée.
        </Toast>
        <Toast tone="danger" duration={0} onClose={nothing}>
          Ce n'est pas ton tour.
        </Toast>
      </div>
      <div className="kit-toast-stage">
        <StageLayout
          head={<StageHead title="Une scène" sub="Ses actions en bas : les toasts restent au-dessus, 3 s." />}
          actions={
            <div className="kit-row">
              <Button variant="ghost" onClick={() => push('neutral', 'Une information, pour 3 s.')}>
                Information
              </Button>
              <Button variant="danger" onClick={() => push('danger', 'Une erreur du serveur, pour 3 s.')}>
                Erreur
              </Button>
            </div>
          }
        >
          <div className="kit-stage-area">zone centrale</div>
        </StageLayout>
        <Toaster toasts={toasts} onClose={id => setToasts(t => t.filter(x => x.id !== id))} />
      </div>
    </>
  );
}
