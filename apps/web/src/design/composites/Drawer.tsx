// A side panel of the shell (`.drawer-left`: the players, pushes the stage; `.drawer-right`: the settings, over the
// stage with a `.backdrop`). Open while `open`: it takes `.is-open` (and so does the backdrop), the CSS slides it,
// nothing is unmounted. Its scrolling content: <DrawerBody> (a column whose children keep their height, in a
// ScrollArea: the body scrolls). A part of its content that starts with a rule and a title: <DrawerHeading>.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { ScrollArea } from './ScrollArea';

export interface DrawerProps {
  side: 'left' | 'right';
  open: boolean;
  /** The right drawer: a click on its backdrop closes it. */
  onClose?: () => void;
  className?: string;
  children?: ReactNode;
}

export function Drawer({ side, open, onClose, className, children }: DrawerProps) {
  const aside = <aside className={cls('drawer', `drawer-${side}`, open && 'is-open', className)}>{children}</aside>;
  return side === 'right' ? (
    <>
      <div className={cls('backdrop', open && 'is-open')} onClick={onClose} />
      {aside}
    </>
  ) : (
    aside
  );
}

export const DrawerBody = ({ children }: { children: ReactNode }) => (
  <ScrollArea viewClassName="drawer-body">{children}</ScrollArea>
);

/** A heading inside a drawer's body: a thick rule, then the title (`.drawer-rule`, `.drawer-heading`). */
export const DrawerHeading = ({ children }: { children: ReactNode }) => (
  <>
    <hr className="drawer-rule" />
    <h3 className="drawer-heading">{children}</h3>
  </>
);
