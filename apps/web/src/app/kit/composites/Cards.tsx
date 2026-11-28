// ?kit: PageCard (a page's card) — plain, offline, accent (the welcome), pending, loading (a LoadingState in it).
import { Button, LoadingState, PageCard } from '../../../design';

export const title = 'PageCard';
export const order = 70;

export default function Cards() {
  return (
    <div className="kit-row kit-cards">
      <PageCard title="Aucun salon">
        <p>Ajoute la clé d'un salon.</p>
        <Button size="big">Choisir un salon</Button>
      </PageCard>
      <PageCard title="Serveur injoignable" tone="offline">
        <p>Aucune réponse.</p>
      </PageCard>
      <PageCard title="Bienvenue" tone="accent">
        <p>Le titre dans la couleur d'accent.</p>
      </PageCard>
      <PageCard title="Salon en attente" tone="pending">
        <p>Un admin doit le créer.</p>
      </PageCard>
      <PageCard>
        <LoadingState>Connexion au salon…</LoadingState>
      </PageCard>
    </div>
  );
}
