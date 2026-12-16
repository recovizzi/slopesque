// ?kit: the glass's two tones, dark and frost (openspec add-draw-motion, « Ton du verre : sombre et givré »), over the
// worst grounds a drawing can give: a pure white, a pure black and a picture. In each cell: a Toolbar with a pressed
// button, the theme button (GlassToneButton: its tooltip says the tone and the next), a Segmented, an open Menu (its
// « Supprimer » in the tone's danger ink), a window (a Modal tone="glass" read from the tone the cell gives:
// GlassTone), and a Breadcrumb, whole and compact.
import { useState, type ReactNode } from 'react';
import {
  Breadcrumb,
  Button,
  Glass,
  GlassToneButton,
  GlassToneProvider,
  IconButton,
  Menu,
  MenuItem,
  Modal,
  ModalButtons,
  Segmented,
  Toolbar,
  type GlassTone,
} from '../../../design';
import { KitItem } from '../parts';

export const title = 'Verre : sombre et givré';
export const order = 96;

const TONES: [GlassTone, string][] = [
  ['dark', 'Sombre (le défaut)'],
  ['frost', 'Givré'],
];
const GROUNDS: [string, string][] = [
  ['white', 'dessin blanc'],
  ['black', 'dessin noir'],
  ['photo', 'photo'],
];

function Cell({ tone, children }: { tone: GlassTone; children: ReactNode }) {
  return (
    <GlassToneProvider tone={tone}>
      <div className="kit-tone-cell" data-glass={tone}>
        {children}
      </div>
    </GlassToneProvider>
  );
}

function Samples({ tone }: { tone: GlassTone }) {
  const [tool, setTool] = useState('brush');
  const [kind, setKind] = useState('blur');
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState(2);
  const trail = ['Projet', 'Personnage', 'Bouche'].slice(0, level + 1);
  return (
    <>
      <Toolbar label="Outils" tone="glass" size="lg" glide>
        {(['cursor', 'brush', 'eraser'] as const).map(icon => (
          <IconButton key={icon} icon={icon} label={icon} tip pressed={tool === icon} onClick={() => setTool(icon)} />
        ))}
      </Toolbar>
      <GlassToneButton value={tone} onChange={() => {}} size="lg" shape="round" tone="glass" />
      <Glass className="kit-glass-bar">
        <Segmented
          tone="glass"
          label="Effet"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'blur', label: 'Flou' },
            { value: 'pixelate', label: 'Pixels' },
          ]}
        />
      </Glass>
      <Menu side="free" tone="glass" label="Grille et repères">
        <MenuItem icon="gridOff" checked={false} onClick={() => {}}>
          Aucune grille
        </MenuItem>
        <MenuItem icon="grid" checked onClick={() => {}}>
          Grille visible
        </MenuItem>
        <MenuItem icon="trash" danger onClick={() => {}}>
          Supprimer
        </MenuItem>
      </Menu>
      <Breadcrumb label="Niveaux" items={trail.slice(0, 2)} onSelect={setLevel} />
      <Breadcrumb label="Niveaux" items={trail} levels={3} compact onSelect={setLevel} />
      <Button variant="ghost" tone="glass" onClick={() => setOpen(true)}>
        Ouvrir une fenêtre
      </Button>
      {open && (
        <Modal title="Durée" tone="glass" onClose={() => setOpen(false)}>
          <p className="modal-text">100 ms par image.</p>
          <ModalButtons>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Fermer
            </Button>
          </ModalButtons>
        </Modal>
      )}
    </>
  );
}

export default function GlassTones() {
  return (
    <div className="kit-tones">
      {TONES.map(([tone, name]) => (
        <div key={tone} className="kit-tone-row">
          {GROUNDS.map(([ground, caption]) => (
            <KitItem key={ground} label={`${name}, sur ${caption}`}>
              <div className={`kit-ground is-${ground}`}>
                <Cell tone={tone}>
                  <Samples tone={tone} />
                </Cell>
              </div>
            </KitItem>
          ))}
        </div>
      ))}
    </div>
  );
}
