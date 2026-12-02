// ?kit: Badge (its tones, sizes, round, mono, custom colours, its geometry by its custom properties: padding, text,
// weight, ring, radius) and Chip (a player's colour, done).
import { hueColor } from '@slopesque/engines';
import { Badge, Chip, cssVars, Stack } from '../../../design';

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
        <Badge tone="neutral" icon="clock">
          Durée 5 min
        </Badge>
        <Badge tone="ok" icon="users">
          Minimum 3 votes
        </Badge>
        <Badge tone="custom" style={cssVars({ 'badge-bg': hueColor(140), 'badge-fg': 'var(--on-color)' })}>
          Couleurs propres
        </Badge>
        <Badge
          tone="custom"
          style={cssVars({ 'badge-pad': '0 var(--space-3)', 'badge-text': 'var(--text-2xs)', 'badge-weight': 800 })}
        >
          Marges et texte propres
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
        <Badge tone="soft" style={cssVars({ 'badge-pad': '3px var(--space-5)', 'badge-text': 'var(--text-md)' })}>
          Valeur
        </Badge>
        <Badge tone="soft" style={cssVars({ 'badge-pad': '3px var(--space-5)', 'badge-radius': 'var(--radius-lg)' })}>
          Valeur longue
        </Badge>
        <Badge
          style={cssVars({
            'badge-pad': '1px var(--space-3)',
            'badge-weight': 800,
            'badge-ring': '0 0 0 2px var(--bg)',
          })}
        >
          ×2
        </Badge>
      </div>
      <Stack as="ul" dir="row" wrap gap={3} justify="center">
        <Chip color={hueColor(222)}>Léa</Chip>
        <Chip color={hueColor(12)} done>
          Tom
        </Chip>
        <Chip color={hueColor(140)}>Zoé</Chip>
      </Stack>
    </>
  );
}
