// ?kit: PageCard, and Card its former name (a page's card) — plain, offline, pending, loading (a LoadingState in it).
import { Button, Card, LoadingState, PageCard } from '../../../design';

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
      <Card title="Ancien nom" tone="pending">
        <p>Card reste valable.</p>
      </Card>
      <PageCard title="Salon en attente" tone="pending">
        <p>Un admin doit le créer.</p>
      </PageCard>
      <PageCard>
        <LoadingState>Connexion au salon…</LoadingState>
      </PageCard>
    </div>
  );
}
