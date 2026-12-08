import { emptyDoc } from '@slopesque/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fail = vi.fn(),
  toast = vi.fn(),
  leave = vi.fn();
vi.mock('../../app/store', () => ({ useStore: { getState: () => ({ fail, toast }) } }));
vi.mock('./reader/store', () => ({ leaveReader: leave }));
const { sendDoc } = await import('./send');

const handle = { final: () => ({ doc: emptyDoc() }) };
beforeEach(() => vi.clearAllMocks());

describe('sendDoc', () => {
  it('sends the final document, leaves the reader and says it was done', async () => {
    const send = vi.fn(async () => ({ ok: true as const }));
    expect(await sendDoc(handle, send, 'Envoyé')).toBe(true);
    expect(send).toHaveBeenCalledWith(emptyDoc());
    expect(leave).toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('Envoyé', 'ok');
  });
  it('toasts a refusal and keeps the reader', async () => {
    expect(await sendDoc(handle, async () => ({ ok: false as const, error: 'Non' }), 'Envoyé')).toBe(false);
    expect(fail).toHaveBeenCalledWith('Non');
    expect(leave).not.toHaveBeenCalled();
  });
  it('does nothing without an editor', async () => {
    const send = vi.fn();
    expect(await sendDoc(null, send, 'Envoyé')).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});
