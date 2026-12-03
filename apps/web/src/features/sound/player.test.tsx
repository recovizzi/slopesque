// @vitest-environment happy-dom
// The header's player (openspec add-sound-player, « La pastille du lecteur », « Ce qui joue », « Lecteur dans
// l'en-tête »): Pause and Play, M mutes, the menu after a hover lists the source with its own button; the place's
// phases — the title leaves, then the player comes; the reverse.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_SOUND } from '@slopesque/shared';
import { HOVER_MS, SoundPlayer } from './SoundPlayer';
import { STEP_MS, SoundSlot, turn } from './SoundSlot';
import { APPEAR_MS, LEAVE_MS, useSound } from './store';

const S = () => useSound.getState();
const video = () => ({
  id: 'frame:1',
  owner: { kind: 'app' as const, id: 'web' },
  title: 'Le tarot en 6 minutes',
  detail: 'Navigateur · site.test',
  state: 'playing' as const,
  audible: true,
  play: vi.fn(),
  pause: vi.fn(),
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  for (const s of S().sources) S().unregister(s.id);
  act(() => void vi.advanceTimersByTime(LEAVE_MS + APPEAR_MS));
  useSound.setState({ settings: DEFAULT_SOUND, loaded: false, shown: false });
  vi.useRealTimers();
});

describe('the player', () => {
  test('Pause, then Play; M mutes and unmutes', () => {
    const v = video();
    act(() => void S().registerSource(v));
    render(<SoundPlayer />);
    fireEvent.click(screen.getByRole('button', { name: 'Mettre en pause' }));
    expect(v.pause).toHaveBeenCalledOnce();
    act(() => S().updateSource('frame:1', { state: 'paused', audible: false }));
    fireEvent.click(screen.getByRole('button', { name: 'Reprendre' }));
    expect(v.play).toHaveBeenCalledOnce();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reprendre' }), { key: 'm' });
    expect(S().settings.muted).toBe(true);
    expect(screen.getByRole('button', { name: 'Rétablir le son de Slopesque (M)' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.keyDown(screen.getByRole('group', { name: 'Son de Slopesque' }), { key: 'M' });
    expect(S().settings.muted).toBe(false);
  });

  test('hovering Play/Pause opens « Ce qui joue », its source with its own button and « Tout mettre en pause »', () => {
    const v = video();
    act(() => void S().registerSource(v));
    render(<SoundPlayer />);
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Mettre en pause' }).parentElement!);
    expect(screen.queryByRole('dialog', { name: 'Ce qui joue' })).toBeNull();
    act(() => void vi.advanceTimersByTime(HOVER_MS));
    const menu = screen.getByRole('dialog', { name: 'Ce qui joue' });
    expect(menu.textContent).toContain('Le tarot en 6 minutes');
    expect(menu.textContent).toContain('Navigateur · site.test');
    fireEvent.click(screen.getByRole('button', { name: 'Mettre en pause : Le tarot en 6 minutes' }));
    expect(v.pause).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Tout mettre en pause' }));
    expect(v.pause).toHaveBeenCalledTimes(2);
  });
});

describe('the title’s place', () => {
  test('the phases: the one shown leaves first, then the other comes', () => {
    expect(turn('title', true)).toBe('title-out');
    expect(turn('player', false)).toBe('player-out');
    expect(turn('title-out', false)).toBe('title-in');
    expect(turn('player-out', true)).toBe('player-in');
  });

  test('the title leaves, then the player comes; the hidden one is inert', () => {
    render(<SoundSlot brand={<span>Slopesque</span>} />);
    const slot = () => document.querySelector('.snd-slot')!;
    expect(slot().className).toBe('snd-slot is-title');
    expect(document.querySelector('.snd-slot-player')!.hasAttribute('inert')).toBe(true);
    act(() => void S().registerSource(video()));
    act(() => void vi.advanceTimersByTime(APPEAR_MS));
    expect(slot().className).toBe('snd-slot is-title-out');
    act(() => void vi.advanceTimersByTime(STEP_MS));
    expect(slot().className).toBe('snd-slot is-player-in');
    act(() => void vi.advanceTimersByTime(STEP_MS));
    expect(slot().className).toBe('snd-slot is-player');
    expect(document.querySelector('.snd-slot-title')!.hasAttribute('inert')).toBe(true);
  });
});
