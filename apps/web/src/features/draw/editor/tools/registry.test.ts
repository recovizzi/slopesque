// The tools' registry: what a profile shows (its tools, in the registry's order), the tool a key chooses, the tool the
// editor starts with.
import { FULL_PROFILE, type EditorProfile } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { firstTool, toolById, toolForKey, toolsFor, TOOLS } from './registry';

const only = (tools: EditorProfile['tools']): EditorProfile => ({ ...FULL_PROFILE, tools });

describe('the tools registry', () => {
  test('the full profile has every tool of the registry but the hosts’ (« Insérer »), in its order', () => {
    expect(toolsFor(FULL_PROFILE).map(t => t.id)).toEqual(TOOLS.map(t => t.id).filter(id => id !== 'insert'));
    expect(toolsFor(only(TOOLS.map(t => t.id))).map(t => t.id)).toEqual(TOOLS.map(t => t.id));
  });

  test('a profile shows only its tools, in the registry’s order', () => {
    expect(toolsFor(only(['zoom', 'shapes'])).map(t => t.id)).toEqual(['shapes', 'zoom']);
    expect(toolsFor(only([]))).toEqual([]);
  });

  test('a key chooses a tool of the profile, with its options; Maj counts', () => {
    const tools = toolsFor(FULL_PROFILE);
    expect(toolForKey(tools, 'v', false)?.tool.id).toBe('select');
    expect(toolForKey(tools, 'O', false)).toMatchObject({
      tool: { id: 'shapes' },
      key: { options: { shape: 'ellipse' } },
    });
    expect(toolForKey(tools, 'l', false)?.key.options).toEqual({ shape: 'line' });
    expect(toolForKey(tools, 'l', true)?.key.options).toEqual({ shape: 'arrow' });
    expect(toolForKey(toolsFor(only(['select'])), 'r', false)).toBeNull();
  });

  test('the editor starts with Sélection, else the first tool of its profile', () => {
    expect(firstTool(toolsFor(FULL_PROFILE))).toBe('select');
    expect(firstTool(toolsFor(only(['zoom', 'shapes'])))).toBe('shapes');
  });

  test('every tool has its own key, a label, defaults and help', () => {
    const own = TOOLS.map(t => t.keys[0].key);
    expect(new Set(own).size).toBe(own.length);
    for (const t of TOOLS) {
      expect(t.label).not.toBe('');
      expect(toolById(t.id)).toBe(t);
      expect(t.help.body).toBeTruthy();
    }
  });
});
