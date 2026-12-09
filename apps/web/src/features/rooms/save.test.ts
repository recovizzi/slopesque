// saveRooms: the device shows my rooms at once; a refusal of the server is said (the store's note).
import { beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../app/store';
import { account } from '../../testing/room';
import { saveRooms } from './save';

const net = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../app/net', () => net);

const ROOMS = [{ key: 'ABCD-EFGH', name: 'Les amis', pending: false }];

beforeEach(() => {
  net.request.mockReset();
  useStore.setState({ account: account({ rooms: [] }), note: '' });
});

test('the rooms are kept on the device and sent', async () => {
  net.request.mockResolvedValue({ ok: true, value: null });
  await saveRooms(ROOMS);
  expect(useStore.getState().account?.rooms).toEqual(ROOMS);
  expect(net.request).toHaveBeenCalledWith('account:set-rooms', { rooms: ROOMS });
  expect(useStore.getState().note).toBe('');
});

test('a refused save is said, the list stays shown', async () => {
  net.request.mockResolvedValue({ ok: false, error: 'Trop de salons.' });
  await saveRooms(ROOMS);
  expect(useStore.getState().note).toBe('Trop de salons.');
  expect(useStore.getState().account?.rooms).toEqual(ROOMS);
});
