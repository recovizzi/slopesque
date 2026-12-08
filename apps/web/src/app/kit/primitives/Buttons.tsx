// ?kit: Button (its variants in each size, with an icon, disabled), its states (pressed, busy, greyed with its reason
// by `blocked`), a feature's colours (--btn-bg / --btn-ink), its geometry (--btn-pad, --btn-text, --btn-weight,
// --btn-gap), done, and LinkButton.
import { useState } from 'react';
import { Button, cssVars, LinkButton } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Button';
export const order = 10;

const AMOUNTS = ['Min', '½ pot', 'Pot'] as const;

export default function Buttons() {
  const [amount, setAmount] = useState<string>('½ pot'),
    [vote, setVote] = useState<'yes' | 'no' | ''>('yes');
  return (
    <>
      {(['md', 'sm', 'xs', 'big'] as const).map(size => (
        <div key={size} className="kit-row">
          <Button size={size}>Valider</Button>
          <Button size={size} variant="ghost">
            Annuler
          </Button>
          <Button size={size} variant="danger" icon="reset">
            Réinitialiser
          </Button>
          <Button size={size} variant="danger-fill">
            Renouveler
          </Button>
          <Button size={size} icon="camera">
            Avec icône
          </Button>
          <Button size={size} disabled>
            Désactivé
          </Button>
        </div>
      ))}
      <div className="kit-row">
        <KitItem label="xs pressed">
          <span className="kit-row">
            {AMOUNTS.map(a => (
              <Button key={a} variant="ghost" size="xs" pressed={amount === a} onClick={() => setAmount(a)}>
                {a}
              </Button>
            ))}
          </span>
        </KitItem>
        <KitItem label="busy">
          <Button busy>Vérifier</Button>
        </KitItem>
        <KitItem label="busy, busyText">
          <Button variant="ghost" size="sm" icon="camera" busy busyText="Envoi…">
            Changer de photo
          </Button>
        </KitItem>
        <KitItem label="done">
          <Button done>Prêt ✓</Button>
        </KitItem>
        <KitItem label="blocked (aria-disabled, its reason as the tooltip)">
          <Button size="sm" icon="send" blocked="Le document est vide.">
            Envoyer dans le chat
          </Button>
        </KitItem>
        <KitItem label="--btn-pad, --btn-text, --btn-weight, --btn-gap">
          <Button
            icon="plus"
            style={cssVars({
              'btn-pad': 'var(--space-3) var(--space-4)',
              'btn-text': 'var(--text-sm)',
              'btn-weight': 800,
              'btn-gap': 'var(--space-2)',
            })}
          >
            Plus serré
          </Button>
        </KitItem>
        <KitItem label="--btn-bg, --btn-ink">
          <span className="kit-row">
            <Button
              style={cssVars({ 'btn-bg': 'var(--ok)', 'btn-ink': 'var(--on-color)' })}
              pressed={vote === 'yes'}
              onClick={() => setVote('yes')}
            >
              Oui
            </Button>
            <Button
              style={cssVars({ 'btn-bg': 'var(--danger)', 'btn-ink': 'var(--on-color)' })}
              pressed={vote === 'no'}
              onClick={() => setVote('no')}
            >
              Non
            </Button>
          </span>
        </KitItem>
      </div>
      <div className="kit-row">
        <LinkButton href="https://example.org" external variant="ghost" size="sm">
          Lien en bouton
        </LinkButton>
      </div>
    </>
  );
}
