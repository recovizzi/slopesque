// A name changed in its field, kept when the field is left (a book's title, its author, a page's name, a Dessin
// project's name): the text typed is a draft; Entrée or leaving the field keeps it, cleaned by the owner's rule
// (`clean`: trimmed by default; empty or null: none) — `onCommit` only when it changed, else the field shows the name
// again. The name changed from outside while the field is not being typed in shows in it. An edit in place (`onEnd`:
// the owner shows its name again once the edit is over, kept or not) also ends on Escape, which gives the old name
// back; a plain field leaves Escape to what holds it (a drawer, a window).
// Props: value, onCommit, clean, onEnd, and a TextInput's (aria-label, maxLength, autoFocus, className, onKeyDown:
// called first).
import { useState } from 'react';
import { TextInput, type TextInputProps } from '../primitives/TextInput';

export type InlineEditProps = Omit<TextInputProps, 'value' | 'onChange' | 'onBlur' | 'defaultValue'> & {
  value: string;
  onCommit: (name: string) => void;
  clean?: (typed: string) => string | null;
  onEnd?: () => void;
};

const trimmed = (s: string) => s.trim();

export function InlineEdit({ value, onCommit, clean = trimmed, onEnd, onKeyDown, ...rest }: InlineEditProps) {
  const [text, setText] = useState(value);
  const [was, setWas] = useState(value);
  if (was !== value) {
    setWas(value);
    setText(value);
  }
  const done = () => {
    const next = clean(text);
    if (next && next !== value) onCommit(next);
    else setText(value);
    onEnd?.();
  };
  return (
    <TextInput
      {...rest}
      value={text}
      onChange={e => setText(e.target.value)}
      onBlur={done}
      onKeyDown={e => {
        onKeyDown?.(e);
        if (e.key === 'Enter') done();
        else if (e.key === 'Escape' && onEnd) {
          e.preventDefault();
          setText(value);
          onEnd();
        }
      }}
    />
  );
}
