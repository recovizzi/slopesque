// ?kit: Reader, the large reading window, over a framed area (its positioned parent): its head (who, when), its body
// that scrolls (a long text), its foot (actions); a click on the backdrop, the ✕ or Escape close it (fading out),
// « Rouvrir » shows it again.
import { useState } from 'react';
import { Badge, Button, Reader } from '../../../design';

export const title = 'Reader';
export const order = 95;

const LINES = Array.from(
  { length: 12 },
  (_, i) =>
    `Paragraphe ${i + 1} : un long texte se lit ici, dans une feuille qui défile sous sa tête et au-dessus de son pied.`,
);

export default function Readers() {
  const [state, setState] = useState<'open' | 'leaving' | 'closed'>('open');
  const close = () => setState('leaving');
  return (
    <>
      <div className="kit-row">
        <Button variant="ghost" onClick={() => setState('open')} disabled={state !== 'closed'}>
          Rouvrir
        </Button>
      </div>
      <div className="kit-lightbox-frame">
        <p>Le contenu du panneau, dessous.</p>
        {state !== 'closed' && (
          <Reader
            label="Règles maison du Tarot"
            onDismiss={close}
            leaving={state === 'leaving'}
            onClosed={() => setState('closed')}
            head={
              <>
                <Badge tone="accent" icon="eye">
                  Aperçu
                </Badge>
                <span>Tel que le salon le lira</span>
              </>
            }
            foot={
              <>
                <Button variant="ghost" onClick={close}>
                  Continuer à écrire
                </Button>
                <Button icon="send">Envoyer dans le chat</Button>
              </>
            }
          >
            <h2>Règles maison du Tarot</h2>
            {LINES.map(l => (
              <p key={l}>{l}</p>
            ))}
          </Reader>
        )}
      </div>
    </>
  );
}
