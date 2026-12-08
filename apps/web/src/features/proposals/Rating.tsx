// A proposition's crowns and the words beside them (openspec: add-proposals-app, « Envie en couronnes », « Moyenne
// cachée jusqu'à mon avis »): my desire in crowns, the others' average in faded gold and a fine line once I rated
// (the server sends none before), « Ton envie ? · 4 avis » then « Toi : 7/10 · les autres : 6,4/10 · 5 avis ».
import { cls, CrownRating } from '../../design';
import { crownsLabel, ratingNote, WORDS } from './model';
import type { ProposalRating } from '@slopesque/shared';

interface Props {
  title: string;
  rating: ProposalRating;
  onRate: (value: number) => void;
  size?: 'md' | 'lg';
  /** No server: the crowns are greyed, with why. */
  offline: boolean;
  className?: string;
}

export function Rating({ title, rating, onRate, size, offline, className }: Props) {
  const note = ratingNote(rating);
  return (
    <span className={cls('proposal-rating', className)}>
      <CrownRating
        size={size}
        value={rating.mine}
        others={rating.othersAverage}
        label={crownsLabel(title)}
        onChange={onRate}
        disabled={offline}
        data-tip={offline ? WORDS.offline : undefined}
      />
      <span className={cls('proposal-note', note.asking && 'is-ask')}>
        <b>{note.lead}</b>
        <span>{note.rest}</span>
      </span>
    </span>
  );
}
