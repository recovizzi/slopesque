// The layout of an activity's stage (`.stage-grid`): its head on top, its central area in the middle (it takes the
// room left: a size container), its actions at the bottom; side by side in a wide but short panel. The Demi-disque,
// the Sondage and the Roulette are laid out so, and so is a personal application. It follows its size container named
// `stage` (the shell's <main class="stage">); see stage.css.
//   head        the head: a StageHead
//   children    the central area (<div class="disk-area">: the historic name, whatever it holds)
//   actions     under the area (<div class="stage-actions">): buttons, hints, an error's Note; left out when not given.
//               It is the stage's bottom band: the Toasts stand above it (data-toast-floor, toast.css)
//   areaProps   attributes of the area's <div> (a drop refused on it: onDragOver, onDrop; data-*)
// The other attributes go to the root <div> (`className` to place it, `data-*`). No CSS custom property.
// Historic classes: .stage-grid, .disk-area, .stage-actions. Sheet: stage.css.
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';

export interface StageLayoutProps extends ComponentProps<'div'> {
  head: ReactNode;
  actions?: ReactNode;
  areaProps?: Omit<ComponentProps<'div'>, 'children'>;
}

export function StageLayout({ head, actions, areaProps, className, children, ...rest }: StageLayoutProps) {
  return (
    <div className={cls('stage-grid', className)} {...rest}>
      {head}
      <div {...areaProps} className={cls('disk-area', areaProps?.className)}>
        {children}
      </div>
      {actions !== undefined && (
        <div className="stage-actions" data-toast-floor="">
          {actions}
        </div>
      )}
    </div>
  );
}
