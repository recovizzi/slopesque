// ?kit: Toast (neutral, ok, danger: role status or alert) as they look, and a Toaster at the bottom of the page.
import { useState } from 'react';
import { Button, Toast, Toaster, type ToastItem } from '../../../design';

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
          Seul l'hôte peut changer ce réglage.
        </Toast>
      </div>
      <div className="kit-row">
        <Button variant="ghost" onClick={() => push('neutral', 'Une information, pour 5 s.')}>
          Information
        </Button>
        <Button variant="danger" onClick={() => push('danger', 'Une erreur du serveur, pour 5 s.')}>
          Erreur
        </Button>
      </div>
      <Toaster toasts={toasts} onClose={id => setToasts(t => t.filter(x => x.id !== id))} />
    </>
  );
}
