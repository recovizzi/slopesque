// The frame of an application that fills the whole panel (`.app-frame`, a region named `label`): a bar on top, a body
// under it that takes all the room left. The bar: « ‹ » back (`back`), the title cut to one line (`title`, with its
// `status` line under it: « Enregistré »), what the app puts in the middle (`middle`: « ‹ 3 / 14 › »), then its
// `actions` (or the actions of a layout: a function of it). The room is measured (frame-layout.ts: `wide`, `normal`, `narrow` by width, `low` by height) and given to
// the body — `children` as a function of the layout, `data-width` and `.is-low` on the frame for the sheets' templates.
// An action: icon, label, `onClick`, `primary` (the filled button: « Terminer »), `labelFrom` (the narrowest width at which
// its label is written next to its icon; icon alone under it), `fold` (the widest at which it leaves the bar for « ⋯ »:
// `narrow` — only there —, or `normal`), `blocked` (why it can't be done: IconButton's, Button's), `tip`. Nothing folded:
// no « ⋯ ». The body scrolls itself (a ScrollArea) unless `scroll={false}`: the app then lays out its own panes.
// Props: label, title, status, back ({ label, onClick }), middle, actions, scroll, layout (given by the owner: nothing
// measured; a test, a kit demo), className, children. Sheet: app-frame.css (no custom property).
import { useRef, type ReactNode } from 'react';
import { cls } from '../cls';
import { Button } from '../primitives/Button';
import { IconButton } from '../primitives/IconButton';
import { Icon, type IconName } from '../primitives/Icon';
import { MenuItem } from './Menu';
import { MenuButton } from './MenuButton';
import { ScrollArea } from './ScrollArea';
import { WIDTHS, useFrameLayout, type FrameLayout, type FrameWidth } from './frame-layout';

export type { FrameLayout, FrameWidth } from './frame-layout';

export interface AppFrameAction {
  id: string;
  label: string;
  icon: IconName;
  onClick: () => void;
  primary?: boolean;
  labelFrom?: Exclude<FrameWidth, 'narrow'>;
  fold?: Exclude<FrameWidth, 'wide'>;
  blocked?: string | null;
}

export interface AppFrameProps {
  label: string;
  title: ReactNode;
  status?: ReactNode;
  back?: { label: string; onClick: () => void };
  middle?: ReactNode;
  /** Its actions, or the actions of a layout (an app whose actions change with the room: the book's studio). */
  actions?: readonly AppFrameAction[] | ((layout: FrameLayout) => readonly AppFrameAction[]);
  scroll?: boolean;
  layout?: FrameLayout;
  className?: string;
  children: ReactNode | ((layout: FrameLayout) => ReactNode);
}

const rank = (w: FrameWidth) => WIDTHS.indexOf(w);

function Action({ a, layout }: { a: AppFrameAction; layout: FrameLayout }) {
  const wide = a.labelFrom !== undefined && rank(layout.width) >= rank(a.labelFrom);
  // the filled button says its word, but for the narrowest width; another says it where `labelFrom` allows
  const written = wide || (a.primary === true && layout.width !== 'narrow');
  if (!a.primary && !written)
    return <IconButton icon={a.icon} label={a.label} tip blocked={a.blocked} onClick={a.onClick} />;
  return (
    <Button
      variant={a.primary ? 'primary' : 'ghost'}
      size="sm"
      icon={a.primary ? undefined : a.icon}
      aria-label={a.label}
      title={written ? undefined : a.label}
      blocked={a.blocked}
      onClick={a.onClick}
    >
      {written ? a.label : <Icon name={a.icon} size={16} />}
    </Button>
  );
}

export function AppFrame({
  label,
  title,
  status,
  back,
  middle,
  actions: givenActions = [],
  scroll = true,
  layout: given,
  className,
  children,
}: AppFrameProps) {
  const root = useRef<HTMLElement>(null);
  const layout = useFrameLayout(root, given);
  const actions = typeof givenActions === 'function' ? givenActions(layout) : givenActions;
  const folded = actions.filter(a => a.fold !== undefined && rank(layout.width) <= rank(a.fold));
  const body = typeof children === 'function' ? children(layout) : children;
  return (
    <section
      ref={root}
      className={cls('app-frame', layout.low && 'is-low', className)}
      aria-label={label}
      data-width={layout.width}
    >
      <header className="app-frame-bar">
        {back && <IconButton icon="chevronLeft" label={back.label} tip onClick={back.onClick} />}
        <div className="app-frame-title">
          <span className="app-frame-name">{title}</span>
          {status != null && <span className="app-frame-status">{status}</span>}
        </div>
        {middle}
        <div className="app-frame-actions">
          {actions
            .filter(a => !folded.includes(a))
            .map(a => (
              <Action key={a.id} a={a} layout={layout} />
            ))}
          {folded.length > 0 && (
            <MenuButton
              label="Plus d’actions"
              trigger={(open, toggle) => (
                <IconButton
                  icon="more"
                  label="Plus d’actions"
                  tip
                  aria-haspopup="menu"
                  aria-expanded={open}
                  onClick={toggle}
                />
              )}
            >
              {close =>
                folded.map(a => (
                  <MenuItem
                    key={a.id}
                    icon={a.icon}
                    disabled={!!a.blocked}
                    tip={a.blocked ?? undefined}
                    onClick={() => (a.onClick(), close())}
                  >
                    {a.label}
                  </MenuItem>
                ))
              }
            </MenuButton>
          )}
        </div>
      </header>
      {scroll ? (
        <ScrollArea className="app-frame-body" viewClassName="app-frame-view">
          {body}
        </ScrollArea>
      ) : (
        <div className="app-frame-body">{body}</div>
      )}
    </section>
  );
}
