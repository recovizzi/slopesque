// What a respondent sees while the poll is open, on the stage or in a poll continued in the chat: the choices (with
// their pictures), a field for a free answer, or the gradient to place a point on. Editable until validated (`can`);
// then my answer, as sent. At the keyboard (openspec: add-poll-app): the choices are a radio group (the arrows pick,
// Entrée validates), the gradient a slider (the arrows move the point, Entrée validates).
import type { KeyboardEvent } from 'react';
import type { PollAnswer as Answer, PollView } from '@slopesque/shared';
import { cls, Note, Pressable, TextInput } from '../../design';
import { ChoiceLabel, ChoicePic, type CustomEmoji } from './ChoiceParts';
import { Gradient, type Dot } from './Gradient';
import { picOf, type Point } from './model';

export type ShownPoll = NonNullable<PollView['poll']>;

interface PollAnswerProps {
  poll: ShownPoll;
  /** My answer, once sent. */
  mine?: Answer;
  /** What I picked, not sent yet. */
  pick: Answer | null;
  free: string;
  can: boolean;
  /** My colour (my point on the gradient). */
  color: string;
  custom: CustomEmoji;
  onPick: (a: Answer) => void;
  onFree: (text: string) => void;
  /** Enter in the free answer's field. */
  onSubmit: () => void;
}

export function PollAnswer({ poll, mine, pick, free, can, color, custom, onPick, onFree, onSubmit }: PollAnswerProps) {
  const sel = mine ?? pick;
  if (poll.kind === 'choices') {
    const n = poll.choices.length,
      focus = typeof sel === 'number' ? sel : 0; // the one Tab reaches (the arrows move between them)
    // a radio group: the arrows pick the previous or next choice (and move the focus with it), Entrée validates
    const key = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
      const d =
        e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (e.key === 'Enter' && sel === i) {
        e.preventDefault();
        onSubmit();
      }
      if (!d) return;
      e.preventDefault();
      const next = (i + d + n) % n;
      onPick(next);
      (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
    };
    return (
      <div className="poll-options" role="radiogroup" aria-label={poll.question}>
        {poll.choices.map((c, i) => {
          const pic = picOf(poll, i);
          return (
            <Pressable
              key={i}
              className={cls('poll-option', sel === i && 'on', pic && 'has-pic')}
              role="radio"
              aria-checked={sel === i}
              tabIndex={i === focus ? 0 : -1}
              disabled={!can}
              onClick={() => onPick(i)}
              onKeyDown={e => key(e, i)}
            >
              {pic && (
                <span className="option-pic">
                  <ChoicePic pic={pic} />
                </span>
              )}
              <span className="option-text">
                <span className="radio" />
                <span>
                  <ChoiceLabel text={c} i={i} custom={custom} />
                </span>
              </span>
            </Pressable>
          );
        })}
      </div>
    );
  }
  if (poll.kind === 'free') {
    if (can)
      return (
        <TextInput
          className="poll-free"
          data-poll="free"
          value={free}
          maxLength={60}
          placeholder="Ta réponse"
          autoComplete="off"
          onChange={e => onFree(e.target.value)}
          onKeyDown={e => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            onSubmit();
          }}
        />
      );
    return mine !== undefined ? (
      <p className="poll-mine">{`Ta réponse : « ${mine as string} »`}</p>
    ) : (
      <Note align="center" size="inherit">
        Chacun écrit sa réponse.
      </Note>
    );
  }
  const dots: Dot[] = sel != null ? [{ at: sel as Point, color, kind: mine !== undefined ? 'mine' : 'pending' }] : [];
  return (
    <Gradient
      choices={poll.choices}
      dots={dots}
      onPick={can ? onPick : undefined}
      at={can && Array.isArray(pick) ? (pick as Point) : null}
      onEnter={onSubmit}
    />
  );
}
