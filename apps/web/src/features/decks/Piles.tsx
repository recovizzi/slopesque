// A creation on the app's table (openspec: add-decks-app): a little pile — a set face up as a sorted deck (the 1 on
// the 2 and the 3, a little deeper: they move less when it tilts), a back as three backs —, the Classique one when
// none; the dotted card that creates one; the confirmation of a deletion.
import type { DeckView } from '@slopesque/shared';
import { ConfirmDialog } from '../../design';
import { BackFace, TrumpCard } from '../cards/faces';
import { drawn } from './model';

export function TrumpPile({ d }: { d: DeckView | null }) {
  return (
    <span className="dk-pile">
      <span className="dk-under u2">
        <TrumpCard n={3} art={d?.cards['3']} className="dk-fill" />
      </span>
      <span className="dk-under u1">
        <TrumpCard n={2} art={d?.cards['2']} className="dk-fill" />
      </span>
      <TrumpCard n={1} art={d?.cards['1']} className="dk-fill" />
    </span>
  );
}

export function BackPile({ d }: { d: DeckView | null }) {
  return (
    <span className="dk-pile">
      <span className="dk-under u2">
        <BackFace back={d} className="dk-fill" />
      </span>
      <span className="dk-under u1">
        <BackFace back={d} className="dk-fill" />
      </span>
      <BackFace back={d} className="dk-fill" />
    </span>
  );
}

export const Ghost = ({ label }: { label: string }) => (
  <span className="dk-ghost">
    <span className="dk-ghost-plus">+</span>
    <span>{label}</span>
  </span>
);

/** « Supprimer » asked first: its pictures are gone for good; a room playing with it keeps it to the end of its deal. */
export function DeleteConfirm({ d, onCancel, onDelete }: { d: DeckView; onCancel: () => void; onDelete: () => void }) {
  const n = d.kind === 'trumps' ? drawn(d) : 1;
  const gone =
    d.kind === 'bots'
      ? 'Ses dix noms sont effacés'
      : n > 1
        ? `Ses ${n} images sont effacées`
        : n === 1
          ? 'Son image est effacée'
          : 'Il est effacé';
  return (
    <ConfirmDialog
      title={`Supprimer « ${d.name} » ?`}
      confirm="Supprimer"
      tone="danger"
      onCancel={onCancel}
      onConfirm={onDelete}
    >
      {gone}, sans retour possible. Un salon qui joue avec la garde jusqu’à la fin de la donne en cours ; la suivante
      repasse au Classique.
    </ConfirmDialog>
  );
}
