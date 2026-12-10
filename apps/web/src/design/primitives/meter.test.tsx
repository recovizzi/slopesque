// @vitest-environment happy-dom
// Meter's markup: its fill (--p), its parts, its blocks and their thresholds, its size and tone, and what a screen
// reader is told (role="meter" with a label, else hidden).
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { cssVars, Meter } from '..';
import { outline } from '../../testing/outline';

const STRENGTH = [
  { from: 0, tone: 'danger' },
  { from: 0.5, tone: 'warn' },
  { from: 1, tone: 'ok' },
] as const;

describe('Meter', () => {
  test('a value: one fill, its share in --p (clamped to 0 → 1), hidden without a label', () => {
    expect(outline(<Meter value={0.25} />)).toEqual({
      tag: 'div',
      classes: ['meter'],
      attrs: { 'aria-hidden': 'true' },
      children: [{ tag: 'span', classes: ['meter-fill'], attrs: { style: '--p:0.25' } }],
    });
    expect(html(<Meter value={1.4} />)).toContain('style="--p:1"');
    expect(html(<Meter value={-2} />)).toContain('style="--p:0"');
  });
  test('its size and tone as words on the root (md and accent: none), its own class after', () => {
    expect(outline(<Meter size="lg" tone="danger" value={0.5} className="timer-bar" />)).toEqual({
      tag: 'div',
      classes: ['danger', 'lg', 'meter', 'timer-bar'],
      attrs: { 'aria-hidden': 'true' },
      children: [{ tag: 'span', classes: ['meter-fill'], attrs: { style: '--p:0.5' } }],
    });
    expect(html(<Meter size="xs" tone="soft" />)).toMatch(/^<div class="meter xs soft"/);
    expect(html(<Meter tone="custom" data-poll="3" />)).toMatch(
      /^<div class="meter custom" aria-hidden="true" data-poll="3">/,
    );
  });
  test('its pace and easing are custom properties set by the feature', () => {
    expect(
      outline(<Meter size="sm" value={0.5} style={cssVars({ 'meter-speed': '0.3s', 'meter-ease': 'ease' })} />),
    ).toEqual({
      tag: 'div',
      classes: ['meter', 'sm'],
      attrs: { 'aria-hidden': 'true', style: '--meter-speed:0.3s;--meter-ease:ease' },
      children: [{ tag: 'span', classes: ['meter-fill'], attrs: { style: '--p:0.5' } }],
    });
  });
  test('a label: role="meter", its value in %', () => {
    expect(outline(<Meter value={0.724} label="Réponses reçues" />)).toEqual({
      tag: 'div',
      classes: ['meter'],
      attrs: {
        role: 'meter',
        'aria-label': 'Réponses reçues',
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-valuenow': '72',
      },
      children: [{ tag: 'span', classes: ['meter-fill'], attrs: { style: '--p:0.724' } }],
    });
  });
  test('segments: one fill each, side by side, each in its tone (the root has none)', () => {
    expect(
      outline(
        <Meter
          size="sm"
          tone="danger"
          segments={[
            { value: 0.5, tone: 'ok' },
            { value: 0.25, tone: 'danger' },
            { value: 0.1, tone: 'accent' },
          ]}
        />,
      ),
    ).toEqual({
      tag: 'div',
      classes: ['meter', 'sm'],
      attrs: { 'aria-hidden': 'true' },
      children: [
        { tag: 'span', classes: ['meter-fill', 'ok'], attrs: { style: '--p:0.5' } },
        { tag: 'span', classes: ['danger', 'meter-fill'], attrs: { style: '--p:0.25' } },
        { tag: 'span', classes: ['meter-fill'], attrs: { style: '--p:0.1' } },
      ],
    });
  });
  test('steps: blocks, the first round(value × steps) lit, in the tone of the threshold reached', () => {
    const at = (value: number) => html(<Meter size="xs" steps={3} value={value} thresholds={[...STRENGTH]} />);
    const lit = (h: string) => h.match(/is-lit/g)?.length ?? 0;
    expect(outline(<Meter size="xs" steps={3} value={0} thresholds={[...STRENGTH]} />)).toEqual({
      tag: 'div',
      classes: ['danger', 'meter', 'steps', 'xs'],
      attrs: { 'aria-hidden': 'true' },
      children: [
        { tag: 'span', classes: ['meter-step'] },
        { tag: 'span', classes: ['meter-step'] },
        { tag: 'span', classes: ['meter-step'] },
      ],
    });
    expect([lit(at(1 / 3)), at(1 / 3).match(/class="meter xs steps (\w+)"/)?.[1]]).toEqual([1, 'danger']);
    expect([lit(at(2 / 3)), at(2 / 3).match(/class="meter xs steps (\w+)"/)?.[1]]).toEqual([2, 'warn']);
    expect([lit(at(1)), at(1).match(/class="meter xs steps (\w+)"/)?.[1]]).toEqual([3, 'ok']);
  });
  test('thresholds on a plain value: the highest reached, else its own tone', () => {
    const t = [
      { from: 0.8, tone: 'ok' },
      { from: 0.4, tone: 'warn' },
    ] as const;
    expect(html(<Meter value={0.2} tone="danger" thresholds={[...t]} />)).toMatch(/^<div class="meter danger"/);
    expect(html(<Meter value={0.5} tone="danger" thresholds={[...t]} />)).toMatch(/^<div class="meter warn"/);
    expect(html(<Meter value={0.9} tone="danger" thresholds={[...t]} />)).toMatch(/^<div class="meter ok"/);
  });
});
