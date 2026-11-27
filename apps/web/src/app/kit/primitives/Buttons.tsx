// ?kit: Button (its variants in each size, with an icon, disabled) and LinkButton.
import { Button, LinkButton } from '../../../design';

export const title = 'Button';
export const order = 10;

export default function Buttons() {
  return (
    <>
      {(['md', 'sm', 'big'] as const).map(size => (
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
        <LinkButton href="https://example.org" external variant="ghost" size="sm">
          Lien en bouton
        </LinkButton>
      </div>
    </>
  );
}
