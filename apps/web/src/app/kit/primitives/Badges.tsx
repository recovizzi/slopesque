// ?kit: Badge (its tones, sizes, round, mono, custom colours, padding, text and outline) and Chip (a player's colour, done).
import { Badge, Chip, colorOf, cssVars } from '../../../design';

export const title = 'Badge, Chip';
export const order = 50;

export default function Badges() {
  return (
    <>
      <div className="kit-row">
        <Badge>Actuel</Badge>
        <Badge tone="soft">Hôte</Badge>
        <Badge tone="neutral">Spectateur</Badge>
        <Badge tone="ok">Prêt</Badge>
        <Badge tone="danger">Coinché</Badge>
        <Badge tone="wait">En attente</Badge>
        <Badge tone="insecure" icon="lock">
          Connexion non chiffrée
        </Badge>
        <Badge tone="custom" style={cssVars({ 'badge-bg': colorOf(140), 'badge-fg': 'var(--on-color)' })}>
          Couleurs propres
        </Badge>
      </div>
      <div className="kit-row">
        <Badge size="xs">xs</Badge>
        <Badge size="sm">sm</Badge>
        <Badge size="md">md</Badge>
        <Badge round tone="soft">
          3
        </Badge>
        <Badge round size="md" tone="neutral">
          D
        </Badge>
        <Badge mono tone="neutral">
          AB12-CD34
        </Badge>
        <Badge mono round tone="ok">
          42
        </Badge>
      </div>
      <div className="kit-row">
        <Badge
          tone="custom"
          style={cssVars({
            'badge-bg': 'var(--cg-paper)',
            'badge-fg': 'var(--ink)',
            'badge-pad': '0 var(--space-3)',
            'badge-size': 'var(--text-2xs)',
            'badge-weight': 800,
            'badge-ring': '0 0 0 1.5px var(--ink)',
          })}
        >
          D
        </Badge>
      </div>
      <ul className="chips">
        <Chip color={colorOf(222)}>Léa</Chip>
        <Chip color={colorOf(12)} done>
          Tom
        </Chip>
        <Chip color={colorOf(140)}>Zoé</Chip>
      </ul>
    </>
  );
}
