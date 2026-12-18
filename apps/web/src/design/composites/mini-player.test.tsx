// @vitest-environment happy-dom
// MiniPlayer: says the state its host gives (Play or Pause, the position and the length) and asks (toggle, seek).
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { MiniPlayer } from '..';

const props = { label: 'Forêt.wav', onToggle: vi.fn(), onSeek: vi.fn() };

describe('MiniPlayer', () => {
  test('paused: Play, the position on its track and the time; a click asks to play', () => {
    render(<MiniPlayer {...props} playing={false} position={12.7} duration={65.2} />);
    fireEvent.click(screen.getByRole('button', { name: 'Écouter Forêt.wav' }));
    expect(props.onToggle).toHaveBeenCalledOnce();
    const track = screen.getByRole<HTMLInputElement>('slider', { name: 'Position dans Forêt.wav' });
    expect([track.value, track.max]).toEqual(['12.7', '65.2']);
    expect(track.getAttribute('aria-valuetext')).toBe('0:12 sur 1:06');
    expect(screen.getByText('0:12 / 1:06')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Lecteur : Forêt.wav' }).classList.contains('mini-player')).toBe(true);
  });
  test('playing: Pause; moving the track seeks there', () => {
    render(<MiniPlayer {...props} playing position={3} duration={10} />);
    expect(screen.getByRole('button', { name: 'Mettre en pause Forêt.wav' })).toBeTruthy();
    fireEvent.change(screen.getByRole('slider'), { target: { value: '7.5' } });
    expect(props.onSeek).toHaveBeenCalledWith(7.5);
  });
  test('a length not known yet: the track waits; disabled: nothing is asked', () => {
    const { rerender } = render(<MiniPlayer {...props} playing={false} position={0} duration={0} />);
    expect(screen.getByRole<HTMLInputElement>('slider').disabled).toBe(true);
    expect(screen.getByText('0:00 / 0:00')).toBeTruthy();
    rerender(<MiniPlayer {...props} playing={false} position={0} duration={4} disabled />);
    expect(screen.getByRole<HTMLButtonElement>('button').disabled).toBe(true);
  });
});
