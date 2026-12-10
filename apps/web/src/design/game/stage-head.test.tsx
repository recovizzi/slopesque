// @vitest-environment happy-dom
// StageHead: the stage's title, sub-line, timer and tools, full or compact (the historic classes the e2e reads).
import { describe, expect, test } from 'vitest';
import { StageHead } from '..';
import { outline } from '../../testing/outline';

const tools = { tag: 'div', classes: ['stage-head-tools'], children: [{ tag: 'u' }] };
const spacer = { tag: 'span', classes: ['stage-head-spacer'] };

describe('StageHead', () => {
  test('full: the title in .topic, the sub-line in .sub, the timer unwrapped, the tools in a row', () => {
    expect(outline(<StageHead title="Q ?" sub="Tour 2" timer={<b />} tools={<u />} />)).toEqual({
      tag: 'header',
      classes: ['stage-head'],
      children: [
        {
          tag: 'div',
          classes: ['stage-head-text'],
          children: [
            { tag: 'h1', classes: ['topic'], children: ['Q ?'] },
            { tag: 'p', classes: ['sub'], children: ['Tour 2'] },
          ],
        },
        { tag: 'b' },
        tools,
      ],
    });
    expect(outline(<StageHead title="Roulette" />)).toEqual({
      tag: 'header',
      classes: ['stage-head'],
      children: [
        {
          tag: 'div',
          classes: ['stage-head-text'],
          children: [{ tag: 'h1', classes: ['topic'], children: ['Roulette'] }],
        },
      ],
    });
  });
  test('compact: one line, the timer and the tools after the spacer', () => {
    expect(
      outline(<StageHead variant="compact" title="Tarot" sub="Donne 1" timer="01:05" className="cg-head" />),
    ).toEqual({
      tag: 'header',
      classes: ['cg-head', 'compact', 'stage-head'],
      children: [
        { tag: 'b', classes: ['stage-head-title'], children: ['Tarot'] },
        { tag: 'span', classes: ['stage-head-sub'], children: ['Donne 1'] },
        spacer,
        { tag: 'span', classes: ['stage-head-timer'], children: ['01:05'] },
      ],
    });
    expect(
      outline(
        <StageHead variant="compact" title="Tarot" tools={<u />}>
          <em />
        </StageHead>,
      ),
    ).toEqual({
      tag: 'header',
      classes: ['compact', 'stage-head'],
      children: [{ tag: 'b', classes: ['stage-head-title'], children: ['Tarot'] }, { tag: 'em' }, spacer, tools],
    });
  });
});
