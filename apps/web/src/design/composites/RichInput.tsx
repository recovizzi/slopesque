// A one-line text field whose pictures stand for pieces of its text (openspec add-stickers-app, ui-library « Champ de
// texte à images », design 13): the chat's field shows a custom emoji's `:name:` as its picture, its value staying the
// text. A contenteditable `div` (role textbox) with a TextInput's look (field.css), whose content is written and read
// by rich-input-dom.ts — never by React, which cannot reconcile what the browser edits. Props: `value` and
// `onChange(value)`, `pictures(text)` (the pieces of a text shown as pictures; memoize it: a new one writes the field
// again), `placeholder`, `maxLength`, `disabled`, `name` (`data-name`, the e2e's selector), `aria-label`, `className`
// (placement), and the div's events (`onKeyDown` and `onPaste` run first: prevented, the field does nothing).
// `ref`: a field's API — `element`, `value`, `selectionStart`, `selectionEnd`, `focus()`, `setSelectionRange()`,
// `setValue(text, at?)` (written at once, the caret at `at`; no onChange, as an input's `value` set by a script).
// A picture is one character for the player: Retour arrière and Suppr erase it whole (with Ctrl or Alt too); paste and
// drop write plain text only (a line break becomes a space), copy and cut give the text (`:name:` for a picture);
// Entrée submits the form; Ctrl+Z and Ctrl+Y (Ctrl+Maj+Z) walk the field's own history (typing grouped by a pause of
// a second), reset when the value is set from outside. Sheet: rich-input.css.
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ClipboardEvent,
  type ComponentProps,
  type DragEvent,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { cls } from '../cls';
import {
  changeEnd,
  offsetAt,
  oneLine,
  paint,
  piecesOf,
  pointFrom,
  select,
  selectionIn,
  shows,
  textOf,
  type RichPicture,
} from './rich-input-dom';
import { FieldHistory } from './rich-input-history';

export type { RichPicture } from './rich-input-dom';

/** The field's API, as an input's. */
export interface RichInputHandle {
  readonly element: HTMLDivElement | null;
  readonly value: string;
  readonly selectionStart: number;
  readonly selectionEnd: number;
  focus(): void;
  setSelectionRange(start: number, end: number): void;
  setValue(text: string, at?: number): void;
}

export type RichInputProps = Omit<
  ComponentProps<'div'>,
  'ref' | 'onChange' | 'children' | 'contentEditable' | 'defaultValue' | 'placeholder'
> & {
  ref?: Ref<RichInputHandle>;
  value: string;
  onChange: (value: string) => void;
  pictures?: (text: string) => readonly RichPicture[];
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
  name?: string;
};

const NONE = () => [];
/** The inputs the browser may do itself (then read back); every other one (a paragraph, a format…) is refused. */
const OWN_INPUTS =
  /^(insertText|insertReplacementText|insertCompositionText|insertFromComposition|deleteContent|deleteWord|deleteSoftLine|deleteHardLine|deleteByDrag|deleteEntireSoftLine|insertTranspose)/;

export function RichInput({
  ref,
  value,
  onChange,
  pictures = NONE,
  placeholder,
  maxLength = Infinity,
  disabled,
  name,
  className,
  onKeyDown,
  onPaste,
  ...rest
}: RichInputProps) {
  const root = useRef<HTMLDivElement>(null);
  const live = useRef({ value, onChange, pictures, maxLength }),
    shown = useRef(value), // the value the field holds
    composing = useRef(false),
    saved = useRef<[number, number] | null>(null), // the last selection in the field
    steps = useRef<FieldHistory | null>(null);
  const history = () => (steps.current ??= new FieldHistory());

  /** The field shows `text` and its pictures (written again only if it differs), the caret put at `caret` if given,
   *  else kept where it was in the text when the field has the focus. */
  const show = (text: string, caret?: number) => {
    const el = root.current!,
      pieces = piecesOf(text, live.current.pictures(text));
    if (!shows(el, pieces)) {
      const keep = caret ?? (el.ownerDocument.activeElement === el ? selectionIn(el)?.[1] : undefined);
      paint(el, pieces);
      if (keep !== undefined) select(el, Math.min(keep, text.length));
    } else if (caret !== undefined) select(el, caret);
  };
  /** A change of the player's, said to the owner and kept in the history: `typed` (grouped with the typing before it
   *  until a pause), `edit` (pasted, cut, dropped, a picture erased: a step of its own), `none` (an undo or a redo). */
  const changed = (text: string, how: 'typed' | 'edit' | 'none' = 'typed') => {
    if (text === shown.current) return;
    if (how !== 'none') history().keep(shown.current, how === 'typed');
    shown.current = text;
    live.current.onChange(text);
  };
  /** The field's content read back after the browser changed it: one line, `maxLength` at most, its pictures. */
  const read = () => {
    const el = root.current!,
      text = textOf(el).slice(0, live.current.maxLength);
    if (!composing.current) show(text);
    changed(text);
  };
  /** The selection replaced by `text` (plain, one line, cut to what `maxLength` leaves), the caret after it. */
  const insert = (text: string) => {
    const el = root.current!,
      now = textOf(el),
      [a, b] = selectionIn(el) ?? [now.length, now.length];
    const s = oneLine(text).slice(0, Math.max(0, live.current.maxLength - (now.length - (b - a))));
    edit(now.slice(0, a) + s + now.slice(b), a + s.length);
  };
  const edit = (text: string, caret: number) => {
    show(text, caret);
    changed(text, 'edit');
  };
  /** Retour arrière (`dir` -1) or Suppr (1) against a picture: erased whole. False: not against one. */
  const erase = (dir: -1 | 1) => {
    const el = root.current!,
      sel = selectionIn(el);
    if (!sel || sel[0] !== sel[1]) return false;
    const text = textOf(el),
      at = sel[0];
    const p = live.current.pictures(text).find(q => (dir < 0 ? q.at + q.len === at : q.at === at));
    if (!p) return false;
    edit(text.slice(0, p.at) + text.slice(p.at + p.len), p.at);
    return true;
  };
  const back = (redo: boolean) => {
    const text = history().back(shown.current, redo);
    if (text === undefined) return;
    show(text, changeEnd(shown.current, text));
    changed(text, 'none');
  };

  useLayoutEffect(() => {
    live.current = { value, onChange, pictures, maxLength };
    const el = root.current!;
    if (value === textOf(el)) {
      if (!composing.current) show(value); // the same text, maybe other pictures
      shown.current = value;
      return;
    }
    // set from outside (the draft back, the field emptied as a message leaves): a new history, the caret at the end
    history().clear();
    shown.current = value;
    show(value, el.ownerDocument.activeElement === el ? value.length : undefined);
  });

  // the browser's own inputs: refused unless plain typing or erasing (then read back); a picture erased whole
  useEffect(() => {
    const el = root.current!;
    const before = (e: InputEvent) => {
      const t = e.inputType;
      if (t === 'historyUndo' || t === 'historyRedo') {
        e.preventDefault();
        back(t === 'historyRedo');
      } else if (/^delete(Content|Word)/.test(t) && erase(t.includes('Backward') ? -1 : 1)) e.preventDefault();
      else if (!OWN_INPUTS.test(t)) e.preventDefault();
      else if (t === 'insertText' && e.data && !composing.current) {
        const now = textOf(el),
          [a, b] = selectionIn(el) ?? [now.length, now.length];
        if (now.length - (b - a) + e.data.length <= live.current.maxLength) return; // typed by the browser
        e.preventDefault();
        insert(e.data); // cut to maxLength
      }
    };
    // the selection kept as it moves in the field: the caret found again when the field is focused by a script
    const track = () => {
      const s = selectionIn(el);
      if (s) saved.current = s;
    };
    const doc = el.ownerDocument;
    el.addEventListener('beforeinput', before);
    doc.addEventListener('selectionchange', track);
    return () => {
      el.removeEventListener('beforeinput', before);
      doc.removeEventListener('selectionchange', track);
    };
  });

  useImperativeHandle(ref, () => ({
    get element() {
      return root.current;
    },
    get value() {
      return shown.current;
    },
    get selectionStart() {
      return (root.current && selectionIn(root.current)?.[0]) ?? saved.current?.[0] ?? shown.current.length;
    },
    get selectionEnd() {
      return (root.current && selectionIn(root.current)?.[1]) ?? saved.current?.[1] ?? shown.current.length;
    },
    focus() {
      const el = root.current;
      if (!el || el.ownerDocument.activeElement === el) return;
      el.focus();
      const [a, b] = saved.current ?? [shown.current.length, shown.current.length];
      select(el, Math.min(a, shown.current.length), Math.min(b, shown.current.length));
    },
    setSelectionRange(start: number, end: number) {
      if (root.current) select(root.current, start, end);
    },
    setValue(text: string, at?: number) {
      if (!root.current) return;
      history().clear();
      shown.current = text;
      show(text, at);
    },
  }));

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || composing.current || e.nativeEvent.isComposing) return;
    const k = e.key.toLowerCase(),
      mod = (e.ctrlKey || e.metaKey) && !e.altKey;
    if (e.key === 'Enter') {
      e.preventDefault();
      root.current!.closest('form')?.requestSubmit();
    } else if ((e.key === 'Backspace' || e.key === 'Delete') && !e.shiftKey) {
      if (erase(e.key === 'Backspace' ? -1 : 1)) e.preventDefault();
    } else if (mod && (k === 'z' || k === 'y')) {
      e.preventDefault();
      back(k === 'y' || e.shiftKey);
    }
  };
  const paste = (e: ClipboardEvent<HTMLDivElement>) => {
    onPaste?.(e);
    if (e.defaultPrevented) return;
    e.preventDefault();
    insert(e.clipboardData.getData('text/plain'));
  };
  const copy = (e: ClipboardEvent<HTMLDivElement>, cut: boolean) => {
    const el = root.current!,
      sel = selectionIn(el);
    if (!sel || sel[0] === sel[1]) return;
    e.preventDefault();
    const text = textOf(el);
    e.clipboardData.setData('text/plain', text.slice(sel[0], sel[1]));
    if (cut && !disabled) edit(text.slice(0, sel[0]) + text.slice(sel[1]), sel[0]);
  };
  const drop = (e: DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('Files')) return; // a file: the drop zone's around the field, if any
    e.preventDefault();
    const el = root.current!,
      at = pointFrom(el.ownerDocument, e.clientX, e.clientY);
    el.focus();
    if (at && el.contains(at[0])) {
      select(el, offsetAt(el, ...at));
    }
    insert(e.dataTransfer.getData('text/plain'));
  };

  return (
    <div
      {...rest}
      ref={root}
      className={cls('rich-input', className)}
      role="textbox"
      aria-multiline="false"
      aria-placeholder={placeholder}
      aria-disabled={disabled || undefined}
      data-placeholder={placeholder}
      data-name={name}
      contentEditable={!disabled}
      onInput={read}
      onKeyDown={key}
      onPaste={paste}
      onCopy={e => copy(e, false)}
      onCut={e => copy(e, true)}
      onDrop={drop}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={() => {
        composing.current = false;
        read();
      }}
    />
  );
}
