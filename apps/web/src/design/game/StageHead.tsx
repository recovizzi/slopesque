// The head of an activity's stage (`.stage-head`): its title, a sub-line (the round, the host…), its timer and its
// tools — in StageLayout's head slot, or alone above a card table or an integration's frame. One API for the four
// heads the features wrote by hand (the Demi-disque, the Sondage and the Roulette; the card table's TableHead; Low
// Tide's bar), in its three variants:
//   full     (the default) the title big and centred (<h1 class="topic">), the sub-line under it (<p class="sub">),
//            then the other children, the timer (a Timer: unwrapped), the tools (a centred row)
//   compact  one framed line (the card table's band): the title, the sub-line cut with « … » (its <b> in the accent),
//            the other children, then on the right the timer (<span class="stage-head-timer">: an Elapsed in
//            monospace) and the tools
//   bar      the same line, bare and smaller (an integration's bar above its frame)
// Props: `title`, `sub`, `timer`, `tools`, `variant`, `children` (after the sub-line: a note); the other attributes go
// to the <header> (`className` to place it, or a class the e2e reads; `data-*`).
// CSS custom property: --stage-title-size (the full title's size; it follows the stage). Sheet: stage.css.
// Classes: .stage-head (.compact, .stage-bar: not `.bar`, the shell's header bar). Historic classes: .stage-head, .topic,
// .sub (the e2e reads `.stage-head .topic`).
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';

export type StageHeadVariant = 'full' | 'compact' | 'bar';

export interface StageHeadProps extends Omit<ComponentProps<'header'>, 'title'> {
  title: ReactNode;
  sub?: ReactNode;
  timer?: ReactNode;
  tools?: ReactNode;
  variant?: StageHeadVariant;
}

const has = (node: ReactNode) => node !== undefined && node !== null && node !== false;

export function StageHead({
  title,
  sub,
  timer,
  tools,
  variant = 'full',
  className,
  children,
  ...rest
}: StageHeadProps) {
  const toolbar = has(tools) && <div className="stage-head-tools">{tools}</div>;
  if (variant === 'full')
    return (
      <header className={cls('stage-head', className)} {...rest}>
        <div className="stage-head-text">
          <h1 className="topic">{title}</h1>
          {has(sub) && <p className="sub">{sub}</p>}
        </div>
        {children}
        {timer}
        {toolbar}
      </header>
    );
  return (
    <header className={cls('stage-head', variant === 'bar' ? 'stage-bar' : variant, className)} {...rest}>
      <b className="stage-head-title">{title}</b>
      {has(sub) && <span className="stage-head-sub">{sub}</span>}
      {children}
      <span className="spacer" />
      {has(timer) && <span className="stage-head-timer">{timer}</span>}
      {toolbar}
    </header>
  );
}
