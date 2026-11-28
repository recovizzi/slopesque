// A row of tabs (`.tabs`; the tabs `.tab`, the current one `.on`, role tab and aria-selected, in a `.tab-list`
// role="tablist" that takes no room: display contents). With an icon, the name is in `.tab-label` (the left drawer
// shows only the icon of the tabs not chosen). `children` come after the tablist, outside it (a close button…).
// Controlled by its parent: a click, or Left / Right (round the ends), Home / End, gives the tab's id to `onChange`;
// only the current tab is in the Tab order.
// Props: `tabs` ({ id, label, icon?, title? }), `value`, `onChange(id)`, `variant` (`line`, the default: tabs on a
// line, the current one on a grey ground; `pills`: tabs as wide as the row, the text centred, rounded, no colour on
// hover — the GIF window's; `icons`: a line whose tabs not chosen show only their icon, their name in a bubble — the
// left drawer's), `className` (placement; the GIF window's `.gif-tabs`). CSS custom properties: none.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Counter, type CounterTone } from '../primitives/Counter';
import { Icon, type IconName } from '../primitives/Icon';
import { onArrowKey, tabStop } from './arrows';

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
  icon?: IconName;
  title?: string;
  /** A counter on the tab's corner (nothing at 0), read after the tab's name with `countLabel` (« Chat, 2 nouveaux
   *  messages »: the name is the label, or the title when the label is not text). */
  count?: number;
  countLabel?: string;
  countTone?: CounterTone;
}
export interface TabsProps<T extends string> {
  tabs: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  variant?: 'line' | 'pills' | 'icons';
  className?: string;
  children?: ReactNode;
}

/** A counted tab's name, its counter read after it (« Chat, 2 nouveaux messages »): an icon tab not chosen hides its
 *  label, so its content alone would say only the count. Undefined: no counter, the content names the tab. */
const countedName = <T extends string>(t: TabItem<T>) => {
  const name = typeof t.label === 'string' ? t.label : t.title;
  return (t.count ?? 0) > 0 && name ? `${name}, ${t.countLabel ?? String(t.count)}` : undefined;
};

export function Tabs<T extends string>({ tabs, value, onChange, variant = 'line', className, children }: TabsProps<T>) {
  const none = tabs.map(() => false),
    current = tabs.findIndex(t => t.id === value),
    stop = tabStop(current, none);
  return (
    <div className={cls('tabs', variant !== 'line' && variant, className)}>
      <div
        className="tab-list"
        role="tablist"
        onKeyDown={e => onArrowKey(e, '.tab', current, none, i => onChange(tabs[i]!.id), true)}
      >
        {tabs.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === value}
            className={cls('tab', t.id === value && 'on', (t.count ?? 0) > 0 && 'has-count')}
            title={t.title}
            aria-label={countedName(t)}
            tabIndex={i === stop ? 0 : -1}
            onClick={() => onChange(t.id)}
          >
            {t.icon ? (
              <>
                <Icon name={t.icon} />
                <span className="tab-label">{t.label}</span>
              </>
            ) : (
              t.label
            )}
            <Counter count={t.count ?? 0} label={t.countLabel ?? String(t.count)} tone={t.countTone} corner />
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
