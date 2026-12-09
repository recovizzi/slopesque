// The Propositions app's pure parts (openspec: add-proposals-app): its words, the time written « il y a 12 min », the
// minutes left to edit or delete, the words beside the crowns, the author's name. Tested (model.test.ts).
import { DOC_EDIT_WINDOW, type MemberView, type ProposalCardView, type ProposalRating } from '@slopesque/shared';
import { OFFLINE } from '../../lib/text';
import { daysBetween, fullDateTime } from '../../lib/moments';
import { minutesLeft as minutesUntil } from '../../lib/moments';

/** The app's id in the registry. */
export const APP = 'proposals';

export const WORDS = {
  app: 'Propositions',
  noRoom: 'Rejoins un salon pour voir ses propositions.',
  offline: OFFLINE,
  create: 'Nouvelle proposition',
  hint: 'Une idée à proposer ?',
  empty:
    'Aucune proposition dans ce salon pour l’instant. Un jeu, un film, une sortie, une idée ? Propose-la : chacun dira son envie avec des couronnes.',
  keep: 'Les propositions restent 30 jours.',
  nothingToExport: 'Rien à télécharger pour l’instant.',
  older: 'Afficher les plus anciennes',
  end: 'C’est tout pour ce salon.',
  unrated: 'Pas encore notées par toi — leur moyenne reste cachée jusqu’à ton avis',
  published: 'Proposition publiée. Modifiable ou supprimable pendant 15 minutes.',
  saved: 'Proposition modifiée.',
  deleted: 'Proposition supprimée.',
  gone: 'Cette proposition n’est plus disponible.',
  titleMissing: 'Donne un titre à ta proposition.',
  former: 'un ancien joueur',
} as const;

/** « 1 proposition », « 27 propositions »: the room's count. */
export const countLabel = (n: number) => `${n} proposition${n > 1 ? 's' : ''}`;

/** « à l’instant », « il y a 12 min », « il y a 3 h », « hier », « il y a 4 jours », then the whole date. */
export function ago(at: number, now: number) {
  const m = Math.floor((now - at) / 60_000);
  if (m < 1) return 'à l’instant';
  if (m < 60) return `il y a ${m} min`;
  const d = daysBetween(at, now);
  if (d === 0) return `il y a ${Math.floor(m / 60)} h`;
  if (d === 1) return 'hier';
  if (d < 30) return `il y a ${d} jours`;
  return fullDateTime(at);
}

/** Whole minutes left to edit or delete a proposition published at `at` (the server's clock): 0 once over. */
export const minutesLeft = (at: number, now: number) => minutesUntil(at + DOC_EDIT_WINDOW, now);

/** The minutes left on a card for me: only its author sees any (the server decides; this is only what to show). */
export const ownLeft = (c: Pick<ProposalCardView, 'author' | 'at'>, me: string, now: number) =>
  c.author !== null && c.author === me ? minutesLeft(c.at, now) : 0;

/** A rating as the French write it (« 6,4 »). */
export const fmt10 = (v: number) => (Math.round(v * 10) / 10).toLocaleString('fr-FR');
const reviews = (n: number) => `${n} avis`;

/** The words beside the crowns: before my rating « Ton envie ? » and how many gave theirs; after, mine and the
 *  others' average (hidden until then: rule 4, the server sends none). */
export function ratingNote(r: ProposalRating): { lead: string; rest: string; asking: boolean } {
  if (r.mine === null)
    return { lead: 'Ton envie ?', rest: r.count ? reviews(r.count) : 'sois le premier', asking: true };
  return {
    lead: `Toi : ${r.mine}/10`,
    rest:
      r.othersAverage === null
        ? 'premier avis'
        : `les autres : ${fmt10(r.othersAverage)}/10 · ${reviews(r.othersCount ?? 0)}`,
    asking: false,
  };
}

/** The author's name as the card writes it: « Toi » for me, the member's name, null for a former player. */
export const authorName = (id: string | null, me: string, members: ReadonlyMap<string, MemberView>) =>
  id === null ? null : id === me ? 'Toi' : (members.get(id)?.name ?? null);

/** The name of the slider of a proposition's crowns. */
export const crownsLabel = (title: string) => `Ton envie pour « ${title} »`;
