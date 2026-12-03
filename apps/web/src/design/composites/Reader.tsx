// A large reading window (`.reader`): on a Lightbox over its positioned parent (in the panel: everything under its
// header; its backdrop, Escape, a click beside it, the focus kept and given back), a sheet (`.reader-sheet`, 760 px at
// most, centred; the whole width in a narrow panel) with its head (`.reader-head`: what its owner puts there, and its
// ✕), its body that scrolls (a ScrollArea: `.reader-body`, the view `.reader-view`) and its foot (`.reader-foot`, its
// actions; none without `foot`). A Texte riche document read in full, or its preview (openspec: add-richtext-app).
// Props: label (its accessible name), onDismiss (Escape, the backdrop, the ✕: its owner sets `leaving`), leaving,
// onClosed, escape (false while a window opened from it is over it), head, foot, bodyRef (the scrolling element),
// className, children. CSS: reader.css (--reader-width: the sheet's largest width).
import type { ReactNode, Ref } from 'react';
import { cls } from '../cls';
import { IconButton } from '../primitives/IconButton';
import { Lightbox } from './Lightbox';
import { ScrollArea } from './ScrollArea';

export interface ReaderProps {
  label: string;
  onDismiss: () => void;
  leaving?: boolean;
  onClosed?: () => void;
  escape?: boolean;
  head: ReactNode;
  foot?: ReactNode;
  bodyRef?: Ref<HTMLDivElement>;
  className?: string;
  children: ReactNode;
}

export function Reader({
  label,
  onDismiss,
  leaving,
  onClosed,
  escape,
  head,
  foot,
  bodyRef,
  className,
  children,
}: ReaderProps) {
  return (
    <Lightbox
      label={label}
      onDismiss={onDismiss}
      leaving={leaving}
      onClosed={onClosed}
      escape={escape}
      className={cls('reader', className)}
    >
      <article className="reader-sheet">
        <header className="reader-head">
          <div className="reader-head-text">{head}</div>
          <IconButton icon="close" label="Fermer" tip onClick={onDismiss} />
        </header>
        <ScrollArea className="reader-body" viewClassName="reader-view" ref={bodyRef}>
          {children}
        </ScrollArea>
        {foot && <footer className="reader-foot">{foot}</footer>}
      </article>
    </Lightbox>
  );
}
