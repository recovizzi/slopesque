// The Navigateur's address field (openspec: add-browser-app, « Signets et suggestions »; design.md, decision 6): a
// combobox whose list holds the bookmarks — all of them on focus, those containing the text once typed. ↑ ↓ choose;
// Tab applies the one chosen (the first once the text filters): it fills the field, never opens; Tab without one moves
// on. A click on one opens it. Entrée opens the text (an address, or its Google search), never a suggestion. Its ✕ (or Maj+Suppr on the one chosen)
// removes the bookmark. Échap closes the list; a click in the field opens it again. The field follows the page shown
// while it isn't being edited. Its protocol — a lock alone, closed on green (https) or open on red (http), no text — is the prefix fused to it.
import { useId, useState, type KeyboardEvent, type Ref } from 'react';
import { cls, IconButton, InputGroup, TextInput } from '../../design';
import { protocolOf } from '../../lib/address';

const SECURE = 'Connexion sécurisée (https)';
const INSECURE = 'Connexion non sécurisée (http)';

export interface AddressFieldProps {
  /** The address shown (the page's), null: none. */
  address: string | null;
  bookmarks: readonly string[];
  /** Opens what is written: the address opened (the field then shows it), or null (refused, said by the app). */
  onOpen: (text: string) => string | null;
  onRemove: (url: string) => void;
  /** Changes each time Recharger is pressed: the field shows the page's address again, what was typed discarded. */
  reset?: number;
  /** The field itself (the focus given back to it). */
  fieldRef?: Ref<HTMLInputElement>;
}

/** The suggestions for `text`: every bookmark before anything is typed, else those containing it. */
export const suggestionsFor = (bookmarks: readonly string[], text: string, typed: boolean) =>
  typed ? bookmarks.filter(b => b.toLowerCase().includes(text.trim().toLowerCase())) : [...bookmarks];

export function AddressField({ address, bookmarks, onOpen, onRemove, reset = 0, fieldRef }: AddressFieldProps) {
  const id = useId();
  const [text, setText] = useState(address ?? ''),
    [seen, setSeen] = useState(address),
    [seenReset, setSeenReset] = useState(reset),
    [editing, setEditing] = useState(false),
    [open, setOpen] = useState(false),
    [typed, setTyped] = useState(false),
    [chosen, setChosen] = useState(-1);
  // adjusted while rendering: the field follows the page, unless I am typing in it
  if (address !== seen) {
    setSeen(address);
    if (!editing) setText(address ?? '');
  }
  if (reset !== seenReset) {
    setSeenReset(reset);
    setEditing(false);
    setText(address ?? '');
    setOpen(false);
  }
  const protocol = address ? protocolOf(address) : null;
  const items = open ? suggestionsFor(bookmarks, text, typed) : [];
  const at = chosen < items.length ? chosen : -1;
  const close = () => {
    setOpen(false);
    setChosen(-1);
  };
  const go = (what: string) => {
    close();
    const url = onOpen(what);
    if (url === null) return;
    setText(url);
    setEditing(false); // done: the field follows the page again
  };
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return setOpen(true);
      if (!items.length) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setChosen((at + step + items.length + (at < 0 && step < 0 ? 1 : 0)) % items.length);
    } else if (e.key === 'Tab' && !e.shiftKey && at >= 0) {
      e.preventDefault();
      setText(items[at]!);
      setTyped(false);
      close();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(text);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      close();
    } else if (e.key === 'Delete' && e.shiftKey && at >= 0) {
      e.preventDefault();
      onRemove(items[at]!);
    }
  };
  return (
    <div className="browser-field">
      <InputGroup
        addon={protocol ? '' : null}
        tone={protocol === 'https' ? 'ok' : 'danger'}
        icon={protocol === 'https' ? 'lock' : 'unlock'}
        addonLabel={protocol === 'https' ? SECURE : INSECURE}
        addonTitle={protocol === 'https' ? SECURE : INSECURE}
      >
        <TextInput
          ref={fieldRef}
          type="text"
          name="address"
          className="browser-address"
          role="combobox"
          aria-label="Adresse du site"
          aria-autocomplete="list"
          aria-expanded={items.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
          placeholder="Adresse ou recherche Google"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={e => {
            setText(e.target.value);
            setEditing(true);
            setTyped(true);
            setOpen(true);
            setChosen(0);
          }}
          onFocus={e => {
            setEditing(true);
            setOpen(true);
            setTyped(false);
            e.currentTarget.select();
          }}
          onClick={() => setOpen(true)}
          onBlur={() => {
            setEditing(false);
            close();
          }}
          onKeyDown={key}
        />
      </InputGroup>
      <ul className="browser-suggest" id={`${id}-list`} role="listbox" aria-label="Signets" hidden={!items.length}>
        {items.map((b, i) => (
          <li
            key={b}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            className={cls('browser-suggestion', i === at && 'on')}
            onMouseDown={e => {
              e.preventDefault(); // the focus stays in the field
              go(b);
            }}
          >
            <span className="browser-suggestion-text">{b}</span>
            <IconButton
              icon="close"
              size="sm"
              label="Retirer ce signet"
              tabIndex={-1}
              onMouseDown={e => {
                e.preventDefault();
                e.stopPropagation();
                onRemove(b);
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
