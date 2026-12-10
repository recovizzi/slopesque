// The console's `accounts:delete` against the built server (dist/): it erases the player's results in the Palmarès,
// found by the stored `player` field, and leaves another player's results alone.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dbUp, startServer, type Server } from './support/server.js';

let srv: Server;

describe.skipIf(!dbUp)('console: accounts:delete', () => {
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv?.stop());

  it("erases the player's Palmarès results, not another player's", async () => {
    const key = await srv.room();
    const gone = await srv.player({ name: 'Léa', join: key });
    const kept = await srv.player({ name: 'Max', join: key });
    const [{ id: roomId }] = await srv.db<[{ id: string }]>`select id from rooms where key = ${key}`;
    const row = (player: string) => ({ player, points: 1, playerCount: 2, humanCount: 2 });
    for (const p of [gone, kept])
      await srv.db`insert into palmares (room_id, game, data) values (${roomId}, 'disk', ${srv.db.json(row(p.id))})`;

    const out = await srv.admin('accounts:delete', gone.id, '--yes');

    expect(out).toContain('1 résultat(s) du palmarès');
    const left = await srv.db<
      { player: string }[]
    >`select data->>'player' as player from palmares where room_id = ${roomId}`;
    expect(left).toEqual([{ player: kept.id }]);
  });
});
