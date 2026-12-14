// The search field of a list (`.search-field`, `type="search"`): the magnifier at its start, the « Effacer » button once
// it holds text (the focus stays in the field), and Escape: the first one clears the text and is consumed, so the piece
// below (a window, the panel) stays open; the next one, on an empty field, gives the focus back to what had it before
// the field took it by its shortcut, and goes on to that piece. `shortcut`: given by the host — `/` (not while typing in
// another field), `Ctrl+F` (`⌘F` too), or both — takes the focus and selects the text; the first one shown at the
// field's end while it is empty. The match of the list by this text is lib/search.ts (`matchesSearch`).
// Controlled: `value`, `onChange(text)`. Props: label (accessible name: « Rechercher »), shortcut, className (placement),
// and the input's own attributes (placeholder, autoFocus, id, onFocus…). Sheet: search-field.css (no custom property).
import { useEffect, useRef, type ComponentProps } from 'react';
import { cls } from '../cls';
import { Icon } from '../primitives/Icon';
import { IconButton } from '../primitives/IconButton';

export type SearchShortcut = '/' | 'Ctrl+F';
const SHORTCUTS: readonly SearchShortcut[] = ['/', 'Ctrl+F'];

export interface SearchFieldProps extends Omit<
  ComponentProps<'input'>,
  'value' | 'onChange' | 'className' | 'type' | 'role'
> {
  value: string;
  onChange: (text: string) => void;
  label?: string;
  /** One shortcut, or several (the first one shown). */
  shortcut?: SearchShortcut | readonly SearchShortcut[];
  className?: string;
}

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName));

const wanted: Record<SearchShortcut, (e: KeyboardEvent) => boolean> = {
  '/': e => e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target),
  'Ctrl+F': e => (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f',
};

export function SearchField({
  value,
  onChange,
  label = 'Rechercher',
  shortcut,
  className,
  onKeyDown,
  ...input
}: SearchFieldProps) {
  const field = useRef<HTMLInputElement>(null);
  const keys: readonly SearchShortcut[] =
    shortcut === undefined ? [] : typeof shortcut === 'string' ? [shortcut] : shortcut;
  const shown = keys[0];
  const listened = keys.join(' ');
  /** What had the focus before the shortcut gave it to the field. */
  const before = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!listened) return;
    const these = SHORTCUTS.filter(k => listened.split(' ').includes(k));
    const take = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !these.some(k => wanted[k](e)) || !field.current) return;
      e.preventDefault();
      if (document.activeElement !== field.current && document.activeElement instanceof HTMLElement)
        before.current = document.activeElement;
      field.current.focus();
      field.current.select();
    };
    document.addEventListener('keydown', take);
    return () => document.removeEventListener('keydown', take);
  }, [listened]);
  return (
    <span className={cls('search-field', className)}>
      <Icon name="search" />
      <input
        {...input}
        ref={field}
        type="search"
        aria-label={label}
        autoComplete="off"
        value={value}
        onChange={e => onChange(e.currentTarget.value)}
        onKeyDown={e => {
          onKeyDown?.(e);
          if (e.key !== 'Escape' || e.defaultPrevented) return;
          if (value) {
            e.preventDefault();
            onChange('');
          } else if (before.current?.isConnected) {
            before.current.focus();
            before.current = null;
          }
        }}
      />
      {value ? (
        <IconButton
          icon="close"
          label="Effacer"
          size="sm"
          onClick={() => {
            onChange('');
            field.current?.focus();
          }}
        />
      ) : (
        shown && <kbd className="search-field-keys">{shown}</kbd>
      )}
    </span>
  );
}
