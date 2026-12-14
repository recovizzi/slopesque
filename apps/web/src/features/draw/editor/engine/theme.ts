// The engine's colours, read from the tokens and the editor's sheet (editor.css: --draw-*), never written in code: a
// hidden probe of the editor takes each custom property as its colour, and the browser resolves it (color-mix, var).
import type { EngineTheme } from './types';

const PROPERTIES: Readonly<Record<keyof EngineTheme, string>> = {
  pasteboard: '--draw-pasteboard',
  veil: '--draw-veil',
  boardShadow: '--draw-board-shadow',
  checkA: '--draw-check-a',
  checkB: '--draw-check-b',
  paper: '--draw-paper',
  grid: '--draw-grid',
  gridStrong: '--draw-grid-strong',
  guide: '--draw-guide',
  accent: '--accent',
  handle: '--draw-handle',
  selection: '--draw-selection',
  markLine: '--draw-mark-line',
  markSafe: '--draw-mark-safe',
  markZone: '--draw-mark-zone',
};

/** The theme as the probe (an element inside the editor) sees it. */
export function readTheme(probe: HTMLElement): EngineTheme {
  const theme = {} as Record<keyof EngineTheme, string>;
  for (const [key, property] of Object.entries(PROPERTIES) as [keyof EngineTheme, string][]) {
    probe.style.color = `var(${property})`;
    theme[key] = getComputedStyle(probe).color;
  }
  probe.style.color = '';
  return theme;
}
