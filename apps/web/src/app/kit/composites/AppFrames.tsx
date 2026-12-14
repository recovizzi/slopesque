// ?kit: AppFrame — the same frame in three boxes (360, 780, 1280 px: its layout measured there) and in a low one
// (360 × 420): the actions that fold into « ⋯ », the words that come back with the room, the body given the layout.
import { AppFrame, Note, type AppFrameAction } from '../../../design';

export const title = 'AppFrame';

const ACTIONS: AppFrameAction[] = [
  { id: 'versions', label: 'Versions', icon: 'history', labelFrom: 'normal', fold: 'narrow', onClick: () => {} },
  { id: 'read', label: 'Voir le livre', icon: 'bookOpen', labelFrom: 'wide', onClick: () => {} },
  { id: 'props', label: 'Propriétés', icon: 'sliders', fold: 'normal', onClick: () => {} },
  { id: 'full', label: 'Plein écran', icon: 'fullscreen', fold: 'narrow', onClick: () => {} },
  { id: 'done', label: 'Terminer', icon: 'send', primary: true, onClick: () => {} },
];

function Demo({ box }: { box: string }) {
  return (
    <div className={`kit-frame ${box}`}>
      <AppFrame
        label="Exemple d’application"
        title="Pipo le petit nuage"
        status="Enregistré"
        back={{ label: 'Retour', onClick: () => {} }}
        actions={ACTIONS}
      >
        {l => (
          <div className="kit-frame-body">
            <Note>{`Gabarit ${l.width}${l.low ? ', bas' : ''}.`}</Note>
          </div>
        )}
      </AppFrame>
    </div>
  );
}

export default function AppFrames() {
  return (
    <>
      <Demo box="w360" />
      <Demo box="w780" />
      <Demo box="w1280" />
      <Demo box="w360 low" />
    </>
  );
}
