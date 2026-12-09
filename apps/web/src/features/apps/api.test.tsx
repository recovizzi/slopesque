// @vitest-environment happy-dom
// What an app reads of the mode through api.ts: whose apps these are (the scope), and whether it is on the stage.
import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { useAppShown, useAppsScope } from './api';
import { resetApps, useApps } from './testing';

beforeEach(() => resetApps());

test('useAppsScope: empty before the account is known, then the scope the mode was loaded for', () => {
  const { result } = renderHook(() => useAppsScope());
  expect(result.current).toBe('');
  act(() => useApps.getState().load('http://s|me'));
  expect(result.current).toBe('http://s|me');
});

test('useAppShown: true only while the app is the one on the stage', () => {
  resetApps('http://s|me');
  const draw = renderHook(() => useAppShown('draw')).result;
  const web = renderHook(() => useAppShown('web')).result;
  expect([draw.current, web.current]).toEqual([false, false]);
  act(() => useApps.getState().launch('draw'));
  expect([draw.current, web.current]).toEqual([true, false]);
  act(() => useApps.getState().launch('web'));
  expect([draw.current, web.current]).toEqual([false, true]);
});

test('resetApps: nothing open, no scope, and the scope given loaded', () => {
  resetApps('http://s|me');
  useApps.getState().launch('draw');
  resetApps();
  expect(useApps.getState()).toMatchObject({ scope: '', active: null, launcher: false });
  resetApps('http://s|you');
  expect(useApps.getState().scope).toBe('http://s|you');
});
