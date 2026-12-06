// ?kit: what lies on the glass or opens from it (openspec ui-library, « Contrôles sur le verre »), over the page as
// Dessin's pasteboard: one rule for every piece — the glass's colours (glass.css). A Menu opened from a glass Toolbar
// (the tools' « ⋯ »: dark, its text light, the active tool ticked in an accent disc), a Menu tone="glass" opened from a
// round button on the glass (the grid's), toggles pressed on the glass (the accent, their icon in --accent-text), and
// a glass panel's controls (Switch, Checkbox, Segmented, a ghost Button, a field), and a menu in titled sections led
// by a choice (MenuSection, a Segmented in the menu: the strip's « ⋯ »).
import { useState } from 'react';
import {
  Button,
  Checkbox,
  Glass,
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  Segmented,
  Switch,
  TextInput,
  Toolbar,
  type IconName,
} from '../../../design';
import { KitItem } from '../parts';

export const title = 'Contrôles sur le verre';
export const order = 95;

const TOOLS: [IconName, string][] = [
  ['cursor', 'Sélection (V)'],
  ['brush', 'Pinceau (B)'],
  ['eraser', 'Gomme (E)'],
];
const RARE: [IconName, string, string][] = [
  ['bucket', 'Pot de peinture', 'G'],
  ['eyedropper', 'Pipette', 'I'],
  ['hand', 'Main', 'H'],
];

function ToolsMenu() {
  const [tool, setTool] = useState('Pipette');
  const [more, setMore] = useState(true);
  return (
    <Toolbar label="Outils" tone="glass" size="lg" orientation="vertical" glide>
      {TOOLS.map(([icon, name]) => (
        <IconButton key={icon} icon={icon} label={name} tip pressed={tool === name} onClick={() => setTool(name)} />
      ))}
      <Popover
        open={more}
        onClose={() => setMore(false)}
        trigger={
          <IconButton
            icon="more"
            label="Plus d’outils"
            tip
            aria-haspopup="menu"
            aria-expanded={more}
            onClick={() => setMore(!more)}
          />
        }
      >
        <Menu side="right" label="Plus d’outils">
          {RARE.map(([icon, name, key]) => (
            <MenuItem key={icon} icon={icon} keys={key} checked={tool === name} onClick={() => setTool(name)}>
              {name}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </Toolbar>
  );
}

function GridMenu() {
  const [open, setOpen] = useState(true);
  const [guides, setGuides] = useState(true);
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <IconButton
          icon="grid"
          label="Grille visible"
          size="lg"
          shape="round"
          tone="glass"
          tip
          pressed
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        />
      }
    >
      <Menu label="Grille et repères" tone="glass">
        <MenuItem icon="gridOff" checked={false} onClick={() => setOpen(false)}>
          Aucune grille
        </MenuItem>
        <MenuItem icon="grid" checked onClick={() => setOpen(false)}>
          Grille visible
        </MenuItem>
        <MenuItem checked={guides} onClick={() => setGuides(!guides)}>
          Repères intelligents
        </MenuItem>
      </Menu>
    </Popover>
  );
}

const SCOPES = [
  { value: 'frame', label: 'Image' },
  { value: 'selection', label: 'Sélection' },
  { value: 'all', label: 'Toutes' },
] as const;

/** The strip's « ⋯ »: « Appliquer à » (a choice in the menu, its round gliding), the frames' actions, « Ordre ». */
function SectionsMenu() {
  const [open, setOpen] = useState(true);
  const [scope, setScope] = useState<(typeof SCOPES)[number]['value']>('selection');
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <IconButton
          icon="more"
          label="Actions sur les images"
          shape="round"
          tone="glass"
          tip
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        />
      }
    >
      <Menu label="Actions sur les images" tone="glass">
        <MenuSection title="Appliquer à">
          <Segmented menu tone="glass" size="xs" value={scope} onChange={setScope} options={[...SCOPES]} />
        </MenuSection>
        <MenuSection title="Images 8 → 20">
          <MenuItem icon="copy" onClick={() => setOpen(false)}>
            Dupliquer les images 8 → 20
          </MenuItem>
          <MenuItem icon="trash" onClick={() => setOpen(false)}>
            Supprimer les images 8 → 20
          </MenuItem>
        </MenuSection>
        <MenuSection title="Ordre">
          <MenuItem onClick={() => setOpen(false)}>Inverser</MenuItem>
          <MenuItem onClick={() => setOpen(false)}>Aller-retour</MenuItem>
        </MenuSection>
      </Menu>
    </Popover>
  );
}

function Pressed() {
  const [bold, setBold] = useState(true),
    [pick, setPick] = useState(true);
  return (
    <Glass className="kit-overlay-bar">
      Texte
      <IconButton icon="bold" label="Gras" size="sm" tip pressed={bold} onClick={() => setBold(!bold)} />
      <IconButton icon="italic" label="Italique" size="sm" tip pressed={false} />
      <IconButton icon="directSelect" label="Traits : choisir" tip pressed={pick} onClick={() => setPick(!pick)} />
    </Glass>
  );
}

function Panel() {
  const [fill, setFill] = useState(true),
    [shadow, setShadow] = useState(true),
    [kind, setKind] = useState('blur');
  return (
    <Glass className="kit-glass-panel">
      <Switch label="Remplir" checked={fill} onChange={setFill} />
      <Checkbox label="Ombre" checked={shadow} onChange={setShadow} />
      <Segmented
        label="Effet"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'blur', label: 'Flou' },
          { value: 'pixelate', label: 'Pixels' },
        ]}
      />
      <TextInput aria-label="Nom" defaultValue="mon_dessin" />
      <Button variant="ghost">Annuler</Button>
    </Glass>
  );
}

export default function GlassControls() {
  return (
    <div className="kit-glass-controls">
      <KitItem label="Menu ouvert depuis une Toolbar de verre (l’outil actif coché)">
        <div className="kit-glass-room is-right">
          <ToolsMenu />
        </div>
      </KitItem>
      <KitItem label="Menu tone glass, depuis un IconButton rond de verre enfoncé">
        <div className="kit-glass-room is-above">
          <GridMenu />
        </div>
      </KitItem>
      <KitItem label="Menu en sections, mené par un choix (Segmented menu, son rond qui glisse)">
        <div className="kit-glass-room is-above is-tall">
          <SectionsMenu />
        </div>
      </KitItem>
      <KitItem label="IconButton enfoncés sur le verre">
        <Pressed />
      </KitItem>
      <KitItem label="Switch, Checkbox, Segmented, champ, Button ghost sur le verre">
        <Panel />
      </KitItem>
    </div>
  );
}
