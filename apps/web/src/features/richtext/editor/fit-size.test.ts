// @vitest-environment happy-dom
// A book's text in its box (openspec: add-book-app, « Boîte d'écriture »): « Appliquer la taille » makes the size each
// run is drawn at its own (a heading's factor applied, rounded down to a tenth of a point, the dialect's least kept),
// one step undone at once, nothing when the text holds; a box just drawn starts in the tool's style while it is empty;
// a line whose runs all say a smaller size takes it (its line box). A headless editor on the book's styles.
import { Editor, type JSONContent } from '@tiptap/core';
import { DecorationSet } from '@tiptap/pm/view';
import { StarterKit } from '@tiptap/starter-kit';
import { BOOK_DOC_LIMITS, BOOK_HEADING_SCALE } from '@slopesque/shared';
import { afterEach, describe, expect, test } from 'vitest';
import { lineSizeCss } from '../view/book-look';
import { keepFittedSizes, startIn, type StartStyle } from './fit-size';
import { bookStyles } from './styles';

let editor: Editor;
afterEach(() => editor.destroy());

const run = (text: string, size: number | null = null) => ({
  type: 'text',
  text,
  marks: size === null ? [] : [{ type: 'textStyle', attrs: { size } }],
});

function make(content: JSONContent[]) {
  editor = new Editor({
    extensions: [StarterKit.configure({ heading: { levels: [1, 2] } }), ...bookStyles()],
    content: { type: 'doc', content },
  });
  return editor;
}

/** The size of each run, in order. */
const sizes = (e: Editor) => {
  const out: unknown[] = [];
  e.state.doc.descendants(n => void (n.isText && out.push(n.marks.find(m => m.type.name === 'textStyle')?.attrs.size)));
  return out;
};

describe('« Appliquer la taille »', () => {
  test('each run at the size it is drawn at: its own, the document’s, a heading’s; one step', () => {
    const e = make([
      { type: 'heading', attrs: { level: 1 }, content: [run('Titre')] },
      { type: 'paragraph', content: [run('Il était '), run('une fois', 20)] },
    ]);
    expect(keepFittedSizes(e, 0.5, 14)).toBe(true);
    expect(sizes(e)).toEqual([Math.floor(14 * BOOK_HEADING_SCALE[1] * 0.5 * 10) / 10, 7, 10]);
    e.commands.undo();
    expect(sizes(e)).toEqual([undefined, undefined, 20]);
  });

  test('rounded down to a tenth, never under the least size', () => {
    const e = make([{ type: 'paragraph', content: [run('a', 13), run('b', 5)] }]);
    keepFittedSizes(e, 0.33, 14);
    expect(sizes(e)).toEqual([4.2, BOOK_DOC_LIMITS.size.min]);
  });

  test('a text that holds (scale 1) or a scale out of range: nothing', () => {
    const e = make([{ type: 'paragraph', content: [run('a')] }]);
    expect(keepFittedSizes(e, 1, 14)).toBe(false);
    expect(keepFittedSizes(e, 0, 14)).toBe(false);
    expect(sizes(e)).toEqual([undefined]);
  });
});

describe('a box just drawn', () => {
  const style: StartStyle = {
    font: { kind: 'builtin', key: 'caveat' },
    size: 18,
    color: '#aa3300',
    bold: true,
    italic: false,
  };

  test('what is typed into its empty text takes the tool’s style; stopped, it does not', () => {
    const e = make([{ type: 'paragraph' }]);
    const stop = startIn(e, style);
    e.commands.insertContent('Il');
    const [first] = e.state.doc.firstChild!.content.content;
    expect(first.marks.map(m => m.type.name).sort()).toEqual(['bold', 'textStyle']);
    expect(first.marks.find(m => m.type.name === 'textStyle')!.attrs).toMatchObject({ size: 18, color: '#aa3300' });
    stop();
    e.commands.clearContent();
    e.commands.insertContent('x');
    expect(e.state.doc.firstChild!.firstChild!.marks).toEqual([]);
  });

  test('a text already there keeps its own', () => {
    const e = make([{ type: 'paragraph', content: [run('déjà')] }]);
    startIn(e, style);
    expect(e.state.storedMarks).toBeNull();
  });
});

describe('a line sized by its text', () => {
  test('every run says a size: the smallest, never over the line’s own', () => {
    expect(lineSizeCss([10, 8])).toBe('min(1em, calc(var(--book-pt) * 8 * var(--book-scale, 1)))');
    expect(lineSizeCss([10], 1)).toBe(
      'min(calc(var(--book-h1) * 1em), calc(var(--book-pt) * 10 * var(--book-scale, 1)))',
    );
  });

  test('a run without a size, or no run: the line keeps its own', () => {
    expect(lineSizeCss([10, null])).toBeNull();
    expect(lineSizeCss([])).toBeNull();
  });

  test('in the editor: a decoration on that line only (its style is lineSizeCss’s; happy-dom drops a min())', () => {
    const e = make([
      { type: 'paragraph', content: [run('petit', 8)] },
      { type: 'paragraph', content: [run('normal')] },
    ]);
    const [set] = e.state.plugins.map(p => p.getState(e.state)).filter(v => v instanceof DecorationSet);
    expect(set.find().map(d => [d.from, d.to])).toEqual([[0, e.state.doc.firstChild!.nodeSize]]);
  });
});
