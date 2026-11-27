// A row of tabs (`.tabs`; the tabs `.tab`, the current one `.on`, role tab and aria-selected, in a `.tab-list`
// role="tablist" that takes no room: display contents). With an icon, the name is in `.tab-label` (the left drawer
// shows only the icon of the tabs not chosen). `children` come after the tablist, outside it (a close button…). A
// feature's own look goes on `className` (the GIF window's tabs: `.gif-tabs`).
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Counter, type CounterTone } from '../primitives/Counter';
import { Icon, type IconName } from '../primitives/Icon';

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
  icon?: IconName;
  title?: string;
  /** A counter on the tab's corner (nothing at 0), read with `countLabel` (« 2 demandes »). */
  count?: number;
  countLabel?: string;
  countTone?: CounterTone;
}
export interface TabsProps<T extends string> {
  tabs: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
  children?: ReactNode;
}

export function Tabs<T extends string>({ tabs, value, onChange, className, children }: TabsProps<T>) {
  return (
    <div className={cls('tabs', className)}>
      <div className="tab-list" role="tablist">
        {tabs.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === value}
            className={cls('tab', t.id === value && 'on', (t.count ?? 0) > 0 && 'has-count')}
            title={t.title}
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
