// ?kit: Badge (its tones) and Chip (a player's colour, done).
import { Badge, Chip, colorOf } from '../../../design';

export const title = 'Badge, Chip';
export const order = 50;

export default function Badges() {
  return (
    <>
      <div className="kit-row">
        <Badge>Actuel</Badge>
        <Badge tone="wait">En attente</Badge>
        <Badge tone="insecure" icon="lock">
          Connexion non chiffrée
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
