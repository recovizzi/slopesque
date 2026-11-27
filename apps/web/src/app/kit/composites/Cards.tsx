// ?kit: Card (a page's card) — plain, offline, pending.
import { Button, Card } from '../../../design';

export const title = 'Card';
export const order = 70;

export default function Cards() {
  return (
    <div className="kit-row kit-cards">
      <Card title="Aucun salon">
        <p>Ajoute la clé d'un salon.</p>
        <Button size="big">Choisir un salon</Button>
      </Card>
      <Card title="Serveur injoignable" tone="offline">
        <p>Aucune réponse.</p>
      </Card>
      <Card title="Salon en attente" tone="pending">
        <p>Un admin doit le créer.</p>
      </Card>
    </div>
  );
}
