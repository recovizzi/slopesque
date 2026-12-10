// @vitest-environment happy-dom
// The apps' memory slots (api.ts, appSlot): each one reads back, as the device keeps it, exactly what the app wrote
// there (keys and JSON values as the panel has always stored them), and a value that does not fit the slot — another
// version's, a broken one — is the slot's initial value, never rendered.
import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { useStore } from '../../app/store';
import { roomState } from '../../testing/room';
import { ASKED, BYPASS_CARD_HIDDEN, BYPASS_OFFERED, HISTORY, TRACKING_CARD_HIDDEN } from '../browser/memory';
import { DRAFT as POLL_DRAFT, SETTINGS as POLL_SETTINGS } from '../poll/memory';
import { EDIT_DRAFT, EDITING as PROPOSAL_EDITING, DRAFT as PROPOSAL_DRAFT } from '../proposals/memory';
import { ASIDE, DRAFT as TEXT_DRAFT, EDITING as TEXT_EDITING } from '../richtext/app/memory';
import { DETAIL, SORT, TAB } from '../stickers/memory';
import { useAppSlot, type AppSlot } from './api';
import { dropCache } from './memory';
import { NO_APPS } from './model';
import { useApps } from './store';

const SCOPE = 'http://s|me';
const ROOM = 'ABCD-EFGH';
// the keys as the panel writes them: `slp-app:<app>|<scope>|<room, or * when shared by the rooms>|<key>`
const shared = (app: string, key: string) => `slp-app:${app}|${SCOPE}|*|${key}`;
const perRoom = (app: string, key: string) => `slp-app:${app}|${SCOPE}|${ROOM}|${key}`;
const keep = (storageKey: string, value: unknown) => localStorage.setItem(storageKey, JSON.stringify(value));

beforeEach(() => {
  localStorage.clear();
  dropCache();
  useApps.setState({ ...NO_APPS, scope: SCOPE, dots: {}, ask: null, launcher: false });
  useStore.setState({ room: roomState({ room: { ...roomState().room, key: ROOM } }) });
});

const read = <T,>(slot: AppSlot<T>) => renderHook(() => useAppSlot(slot)).result.current[0];

const doc = { v: 1, title: 'Titre', content: [{ type: 'paragraph', attrs: { align: null }, content: [] }] };
const draft = { doc, pictures: { a: null, b: { src: '/media/x', full: null, w: 1, h: 1, animated: false } } };
const pollDraft = { kind: 'choices', question: 'Pizza ?', choices: ['a', 'b'], pics: [null, null], keys: [1, 2] };

test('the values the apps keep today are read back as they were written', () => {
  keep(shared('poll', 'draft'), pollDraft);
  keep(shared('poll', 'settings'), { seconds: 900, secret: true, min: 3 });
  keep(shared('web', 'history'), { entries: ['https://a.fr/', 'https://b.fr/'], at: 1 });
  keep(shared('web', 'asked'), true);
  keep(shared('web', 'trackingCardHidden'), true);
  keep(shared('web', 'bypassOffered'), true);
  keep(shared('web', 'bypassCardHidden'), true);
  keep(shared('text', 'draft'), draft);
  keep(shared('text', 'aside'), draft);
  keep(shared('text', 'editing'), { room: ROOM, id: 7, at: 1000, until: 2000, original: doc });
  keep(perRoom('stickers', 'tab'), 'emoji');
  keep(perRoom('stickers', 'sort'), { stickers: 'gif', emoji: 'az' });
  keep(perRoom('stickers', 'detail'), 'abc');
  keep(perRoom('proposals', 'draft'), draft);
  keep(perRoom('proposals', 'edit-draft'), draft);
  keep(perRoom('proposals', 'editing'), { id: 3, at: 10, until: 20, original: doc });
  expect(read(POLL_DRAFT)).toEqual(pollDraft);
  expect(read(POLL_SETTINGS)).toEqual({ seconds: 900, secret: true, min: 3 });
  expect(read(HISTORY)).toEqual({ entries: ['https://a.fr/', 'https://b.fr/'], at: 1 });
  for (const slot of [ASKED, TRACKING_CARD_HIDDEN, BYPASS_OFFERED, BYPASS_CARD_HIDDEN]) expect(read(slot)).toBe(true);
  expect(read(TEXT_DRAFT)).toEqual(draft);
  expect(read(ASIDE)).toEqual(draft);
  expect(read(TEXT_EDITING)).toEqual({ room: ROOM, id: 7, at: 1000, until: 2000, original: doc });
  expect(read(TAB)).toBe('emoji');
  expect(read(SORT)).toEqual({ stickers: 'gif', emoji: 'az' });
  expect(read(DETAIL)).toBe('abc');
  expect(read(PROPOSAL_DRAFT)).toEqual(draft);
  expect(read(EDIT_DRAFT)).toEqual(draft);
  expect(read(PROPOSAL_EDITING)).toEqual({ id: 3, at: 10, until: 20, original: doc });
});

test('null kept for a nullable slot is a value (an edit over, nothing aside, no detail open)', () => {
  keep(shared('text', 'aside'), null);
  keep(perRoom('stickers', 'detail'), null);
  expect(read(ASIDE)).toBeNull();
  expect(read(DETAIL)).toBeNull();
});

test('a value written by a slot is stored under the same key, as JSON', () => {
  const { result } = renderHook(() => useAppSlot(POLL_SETTINGS));
  act(() => result.current[1]({ seconds: 180, secret: false, min: null }));
  expect(JSON.parse(localStorage.getItem(shared('poll', 'settings'))!)).toEqual({
    seconds: 180,
    secret: false,
    min: null,
  });
  act(() => TAB.set('emoji'));
  expect(localStorage.getItem(perRoom('stickers', 'tab'))).toBe('"emoji"');
});

test('a value that does not fit its slot is the initial value', () => {
  keep(shared('poll', 'draft'), { kind: 'choices', question: 'Pizza ?', choices: ['a', 'b'], pics: [null, null] }); // no keys
  keep(shared('poll', 'settings'), { seconds: 7, secret: false, min: null });
  keep(shared('web', 'history'), { entries: ['x'], at: 4 });
  keep(shared('web', 'asked'), 'yes');
  keep(shared('text', 'draft'), { doc: { v: 2, title: '', content: [] }, pictures: {} });
  keep(shared('text', 'editing'), { room: ROOM, id: 'seven' });
  keep(perRoom('stickers', 'tab'), 'gifs');
  keep(perRoom('stickers', 'sort'), { stickers: 'az', emoji: 'new' }); // « az »: not an order of the stickers
  keep(perRoom('proposals', 'editing'), 12);
  expect(read(POLL_DRAFT)).toBe(POLL_DRAFT.initial);
  expect(read(POLL_SETTINGS)).toBe(POLL_SETTINGS.initial);
  expect(read(HISTORY)).toBe(HISTORY.initial);
  expect(read(ASKED)).toBe(false);
  expect(read(TEXT_DRAFT)).toBe(TEXT_DRAFT.initial);
  expect(read(TEXT_EDITING)).toBeNull();
  expect(read(TAB)).toBe('stickers');
  expect(read(SORT)).toBe(SORT.initial);
  expect(read(PROPOSAL_EDITING)).toBeNull();
});

test('a value that is not JSON at all is the initial value', () => {
  localStorage.setItem(shared('poll', 'draft'), '{not json');
  expect(read(POLL_DRAFT)).toBe(POLL_DRAFT.initial);
});
