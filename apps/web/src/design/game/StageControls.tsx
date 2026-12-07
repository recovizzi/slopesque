// What goes under a stage's area, in the layout's actions slot: StageActions, a centred column of buttons, hints and
// notes, at most 440 px wide; StageWord, the word the round is about, big (the Demi-disque's, the Roulette's winner).
// StageActions takes a Stack's props (`as="form"`, `gap`, `justify`…). Classes: `.stage-controls`, `.stage-word`.
// Sheet: stage.css.
import type { ComponentProps } from 'react';
import { cls } from '../cls';
import { Stack, type StackProps } from '../primitives/Stack';

export function StageActions({ className, ...rest }: StackProps) {
  return <Stack align="center" className={cls('stage-controls', className)} {...rest} />;
}

export function StageWord({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cls('stage-word', className)} {...rest} />;
}
