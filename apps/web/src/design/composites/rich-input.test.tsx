// @vitest-environment happy-dom
// RichInput (openspec add-stickers-app, ui-library « Champ de texte à images »): its value a text, the pieces it is told
// shown as pictures (written again when the text or the pictures change), a picture erased whole, plain text pasted on
// one line, the text of a picture copied, Entrée submitting its form, its own undo, its API as an input's.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState, type Ref } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { RichInput, type RichInputHandle } from '..';
import { changeEnd, piecesOf, textOf } from './rich-input-dom';
import { FieldHistory } from './rich-input-history';

afterEach(cleanup);

const SRC = 'data:image/png;base64,AA==';
const pictures = (text: string) =>
  [...text.matchAll(/:([a-z]+):/g)].filter(m => m[1] === 'ouf').map(m => ({ at: m.index, len: 5, src: SRC }));

function Field({
  ref,
  start,
  onSubmit,
  max,
}: {
  start?: string;
  onSubmit?: () => void;
  max?: number;
  ref?: Ref<RichInputHandle>;
}) {
  const [v, setV] = useState(start ?? '');
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        onSubmit?.();
      }}
    >
      <RichInput
        ref={ref}
        aria-label="Message"
        name="text"
        placeholder="Écrire…"
        value={v}
        onChange={setV}
        pictures={pictures}
        maxLength={max}
      />
      <output>{v}</output>
    </form>
  );
}
const box = () => screen.getByRole('textbox', { name: 'Message' });
const value = () => document.querySelector('output')!.textContent;
const pics = () => [...box().querySelectorAll('img')].map(i => i.dataset.text);
/** The caret put at the value's offset `at`, as a click would. */
const caret = (h: RichInputHandle, at: number) => act(() => h.setSelectionRange(at, at));

describe('RichInput', () => {
  test('a textbox with its name, placeholder and e2e name; a value shows its pictures, its text unchanged', () => {
    render(<Field start="salut :ouf: et :inconnu:" />);
    const el = box();
    expect(el.getAttribute('contenteditable')).toBe('true');
    expect(el.getAttribute('aria-placeholder')).toBe('Écrire…');
    expect(el.dataset.name).toBe('text');
    expect(pics()).toEqual([':ouf:']);
    expect(el.querySelector('img')!.alt).toBe(':ouf:');
    expect(textOf(el)).toBe('salut :ouf: et :inconnu:');
  });

  test('typed: a whole `:ouf:` becomes its picture, the value stays its text', async () => {
    const user = userEvent.setup();
    render(<Field />);
    await user.click(box());
    await user.keyboard('trop bien :ou');
    expect(pics()).toEqual([]);
    await user.keyboard('f:');
    expect(pics()).toEqual([':ouf:']);
    expect(value()).toBe('trop bien :ouf:');
    await user.keyboard(' !');
    expect(value()).toBe('trop bien :ouf: !');
  });

  test('Retour arrière after a picture, Suppr before it: erased whole, never letter by letter', async () => {
    const user = userEvent.setup(),
      h = createRef<RichInputHandle>();
    render(<Field start="trop :ouf: bien" ref={h} />);
    await user.click(box());
    caret(h.current!, 10);
    await user.keyboard('{Backspace}');
    expect(value()).toBe('trop  bien');
    expect(pics()).toEqual([]);
    expect(h.current!.selectionStart).toBe(5);
    act(() => h.current!.setValue('a:ouf:b', 1));
    await user.keyboard('{Delete}');
    expect(textOf(box())).toBe('ab');
  });

  test('pasted: the plain text only, on one line, cut to maxLength; its `:ouf:` shown as the picture', () => {
    const h = createRef<RichInputHandle>();
    render(<Field start="x" max={20} ref={h} />);
    box().focus();
    caret(h.current!, 1);
    const data: Record<string, string> = { 'text/plain': ' :ouf:\nsur deux lignes', 'text/html': '<b>gras</b>' };
    fireEvent.paste(box(), { clipboardData: { getData: (t: string) => data[t] ?? '' } });
    expect(value()).toBe('x :ouf: sur deux lig');
    expect(pics()).toEqual([':ouf:']);
    expect(box().querySelector('b')).toBeNull();
  });

  test('copied or cut: the text of the selection, a picture as its `:name:`', () => {
    const h = createRef<RichInputHandle>();
    render(<Field start="trop :ouf: bien" ref={h} />);
    box().focus();
    act(() => h.current!.setSelectionRange(2, 11));
    const set = vi.fn();
    fireEvent.copy(box(), { clipboardData: { setData: set } });
    expect(set).toHaveBeenCalledWith('text/plain', 'op :ouf: ');
    fireEvent.cut(box(), { clipboardData: { setData: set } });
    expect(value()).toBe('trbien');
  });

  test('Entrée submits the form; Ctrl+Z and Ctrl+Y undo and redo a paste', async () => {
    const user = userEvent.setup(),
      sent = vi.fn(),
      h = createRef<RichInputHandle>();
    render(<Field start="ok" onSubmit={sent} ref={h} />);
    await user.click(box());
    caret(h.current!, 2);
    fireEvent.paste(box(), { clipboardData: { getData: () => ' :ouf:' } });
    expect(value()).toBe('ok :ouf:');
    await user.keyboard('{Control>}z{/Control}');
    expect(value()).toBe('ok');
    await user.keyboard('{Control>}y{/Control}');
    expect(value()).toBe('ok :ouf:');
    await user.keyboard('{Enter}');
    expect(sent).toHaveBeenCalledOnce();
    expect(value()).toBe('ok :ouf:');
  });

  test('its API: setValue writes at once (no onChange), the caret where asked; focus finds the caret again', () => {
    const h = createRef<RichInputHandle>(),
      onChange = vi.fn();
    render(<RichInput ref={h} aria-label="Message" value="" onChange={onChange} pictures={pictures} />);
    box().focus();
    act(() => h.current!.setValue('ah :ouf: oh', 3));
    expect(onChange).not.toHaveBeenCalled();
    expect(h.current!.value).toBe('ah :ouf: oh');
    expect([h.current!.selectionStart, h.current!.selectionEnd]).toEqual([3, 3]);
    expect(h.current!.element).toBe(box());
    act(() => h.current!.setSelectionRange(5, 5)); // inside the picture: after it
    expect(h.current!.selectionStart).toBe(8);
  });

  test('a value set from outside, or other pictures: written again; a name no longer a picture is text', () => {
    const { rerender } = render(
      <RichInput aria-label="Message" value="a :ouf:" onChange={() => {}} pictures={pictures} />,
    );
    expect(pics()).toEqual([':ouf:']);
    rerender(<RichInput aria-label="Message" value="a :ouf:" onChange={() => {}} pictures={() => []} />);
    expect(pics()).toEqual([]);
    expect(box().textContent).toBe('a :ouf:');
    rerender(<RichInput aria-label="Message" value="" onChange={() => {}} pictures={pictures} />);
    expect(box().childNodes).toHaveLength(0); // empty: the placeholder shows (:empty)
  });

  test('disabled: not editable, said so', () => {
    render(<RichInput aria-label="Message" value="hors ligne" onChange={() => {}} disabled />);
    expect(box().getAttribute('contenteditable')).toBe('false');
    expect(box().getAttribute('aria-disabled')).toBe('true');
  });
});

describe('its pieces', () => {
  test('piecesOf: the text around the pictures, an overlapping or outside one left as text', () => {
    expect(
      piecesOf('a :ouf: b', [
        { at: 2, len: 5, src: 's' },
        { at: 4, len: 5, src: 't' },
      ]),
    ).toEqual([{ text: 'a ' }, { text: ':ouf:', src: 's' }, { text: ' b' }]);
    expect(piecesOf('ab', [{ at: 1, len: 5, src: 's' }])).toEqual([{ text: 'ab' }]);
  });

  test('changeEnd: where a restored text differs from the one before ends', () => {
    expect(changeEnd('hello world', 'hello')).toBe(5);
    expect(changeEnd('hello', 'hello world')).toBe(11);
    expect(changeEnd('ab', 'aXb')).toBe(2);
  });

  test('FieldHistory: typing joined until a pause of a second, an edit a step of its own', () => {
    const h = new FieldHistory();
    h.keep('', true, 0);
    h.keep('a', true, 500);
    h.keep('ab', true, 2000); // after a pause: a new step
    h.keep('abc', false, 2100); // a paste
    expect(h.back('abc!', false)).toBe('abc');
    expect(h.back('abc', false)).toBe('ab');
    expect(h.back('ab', false)).toBe('');
    expect(h.back('', false)).toBeUndefined();
    expect(h.back('', true)).toBe('ab');
  });
});
