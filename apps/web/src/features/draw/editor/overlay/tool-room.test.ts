// @vitest-environment happy-dom
// The tool column in a low editor (tool-room.ts): the room measured above the colours, the last main tools folded into
// « ⋯ », the active one kept in the column; everything shown when it fits or nothing is measured.
import { describe, expect, it } from 'vitest';
import type { ToolDef } from '../tools/types';
import { fold, toolRoom } from './tool-room';

const tools = ['select', 'nodes', 'pen', 'brush', 'eraser', 'shapes', 'text'].map(id => ({ id }) as ToolDef);
const ids = (xs: readonly ToolDef[]) => xs.map(t => t.id);

describe('fold', () => {
  it('shows every main tool when they fit with « ⋯ », or when nothing is measured', () => {
    expect(fold(tools, 'select', 8)).toEqual({ shown: tools, folded: [] });
    expect(fold(tools, 'select', null)).toEqual({ shown: tools, folded: [] });
  });

  it('moves the last ones into « ⋯ », keeping the active tool in the column', () => {
    expect(ids(fold(tools, 'select', 5).shown)).toEqual(['select', 'nodes', 'pen', 'brush']);
    expect(ids(fold(tools, 'select', 5).folded)).toEqual(['eraser', 'shapes', 'text']);
    expect(ids(fold(tools, 'text', 5).shown)).toEqual(['select', 'nodes', 'pen', 'text']);
    expect(ids(fold(tools, 'text', 5).folded)).toEqual(['brush', 'eraser', 'shapes']);
    expect(ids(fold(tools, 'pen', 1).shown)).toEqual(['pen']);
  });
});

/** An editor's column of one button, and its bottom row of two pieces (`bottom`). */
function editor(bottom: boolean) {
  const el = (cls: string, tag = 'div', ...kids: Element[]) => {
    const e = document.createElement(tag);
    e.className = cls;
    e.append(...kids);
    return e;
  };
  const row = bottom ? [el('draw-bottom', 'div', el('a', 'span'), el('b', 'span'))] : [];
  return el('ed', 'div', el('draw-tools', 'div', el('', 'button')), ...row);
}

describe('toolRoom', () => {
  const box = (el: Element, top: number, height: number) =>
    (el.getBoundingClientRect = () => ({ top, height }) as DOMRect);

  it('counts the buttons that hold between the column’s top and the colours', () => {
    const ed = editor(true);
    box(ed.querySelector('.draw-tools')!, 50, 0);
    box(ed.querySelector('button')!, 50, 28);
    const [a, b] = ed.querySelectorAll('.draw-bottom > *');
    box(a, 260, 36);
    box(b, 230, 36); // the options above the colours (narrow)
    expect(toolRoom(ed)).toBe(6); // (230 − 50 − 7) / 28
    box(b, 0, 0); // no options for this tool: not shown, no box
    expect(toolRoom(ed)).toBe(7); // (260 − 50 − 7) / 28
  });

  it('counts the column’s padding, border and the gaps between its buttons', () => {
    const ed = editor(true);
    document.body.append(ed); // its computed style read
    const column = ed.querySelector<HTMLElement>('.draw-tools')!;
    Object.assign(column.style, { rowGap: '2px', paddingTop: '2px', paddingBottom: '2px' });
    Object.assign(column.style, { borderTopWidth: '1px', borderBottomWidth: '1px', borderStyle: 'solid' });
    box(column, 164, 0);
    box(ed.querySelector('button')!, 166, 28);
    const [a, b] = ed.querySelectorAll('.draw-bottom > *');
    box(a, 376, 36);
    box(b, 0, 0);
    // 6 buttons: 6 × 28 + 5 × 2 + 6 = 184 px, 28 px above the colours; a 7th (214 px) would touch them
    expect(toolRoom(ed)).toBe(6); // (376 − 164 − 6 − 7 + 2) / 30
    ed.remove();
  });

  it('is null without a layout', () => {
    expect(toolRoom(editor(false))).toBeNull();
  });
});
