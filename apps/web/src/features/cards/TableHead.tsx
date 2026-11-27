// A card table's header, the compact band of a stage (StageHead, variant `compact`): the game, what is going on (the
// round, the contract, whose turn), the game's clock (an Elapsed: only it is drawn again every second, on the server's
// time) and the rules — or, before the first deal, the game and what to do (no clock, no rules).
// Historical classes, kept as the e2e's marks: `.cg-head` (the band), `.cg-title` (the game), `.cg-info` (the line).
import type { ReactNode } from 'react';
import { useClockSkew } from '../../app/hooks';
import { Elapsed, IconButton, StageHead } from '../../design';

interface TableHeadProps {
  title: string;
  info: ReactNode;
  /** The game's start (the clock), on the server's time; none: no clock (before the deal). */
  start?: number;
  /** None: no rules' button (before the deal). */
  onRules?: () => void;
}

export function TableHead({ title, info, start, onRules }: TableHeadProps) {
  const skew = useClockSkew();
  return (
    <StageHead
      variant="compact"
      className="cg-head"
      title={<span className="cg-title">{title}</span>}
      sub={<span className="cg-info">{info}</span>}
      timer={start !== undefined && <Elapsed since={start} skew={skew} title="Temps de jeu" />}
      tools={
        onRules && (
          <IconButton
            icon="info"
            label="Règles du jeu"
            size="sm"
            className="cg-rules"
            data-action="cards-rules"
            onClick={onRules}
          />
        )
      }
    />
  );
}
