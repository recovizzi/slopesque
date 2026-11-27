// A bordered surface that holds a block of the interface (a vote, a poll, a count, a warning), and its head.
// Panel props: `as` (div, section, aside, article), `tone` (plain, sunken, accent, ok, danger, dashed: the
// colours of its frame and background), `pad` (xs, sm, md by default, lg), `elevated` (a shadow), `className`, and
// the other attributes of the element. PanelHead props: `icon`, `title`, `aside` (what sits at the end, in a
// row: a timer, a counter, a size and a close button). CSS custom properties (panel.css; set on the feature's own class): --panel-gap (between its blocks),
// --panel-pad (its padding, at any `pad`), --panel-line (its border's colour; the tone sets it otherwise).
// Sheet: panel.css.
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from '../primitives/Icon';

export type PanelTone = 'plain' | 'sunken' | 'accent' | 'ok' | 'danger' | 'dashed';
export type PanelPad = 'xs' | 'sm' | 'md' | 'lg';
export type PanelProps = Omit<ComponentProps<'div'>, 'title'> & {
  as?: 'div' | 'section' | 'aside' | 'article';
  tone?: PanelTone;
  pad?: PanelPad;
  elevated?: boolean;
};

export function Panel({ as: Tag = 'div', tone = 'plain', pad = 'md', elevated, className, ...rest }: PanelProps) {
  return (
    <Tag
      className={cls(
        'panel',
        tone !== 'plain' && tone,
        pad !== 'md' && `pad-${pad}`,
        elevated && 'elevated',
        className,
      )}
      {...rest}
    />
  );
}

export interface PanelHeadProps {
  icon?: IconName;
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
}

export function PanelHead({ icon, title, aside, className }: PanelHeadProps) {
  return (
    <div className={cls('panel-head', className)}>
      {icon && <Icon name={icon} size={16} className="panel-icon" />}
      <b className="panel-title">{title}</b>
      {aside !== undefined && <span className="panel-aside">{aside}</span>}
    </div>
  );
}
