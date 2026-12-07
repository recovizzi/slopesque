import { describe, expect, it } from 'vitest';
import { EXCEPTIONS, serverLayerProblems } from './server-layers.mjs';

const check = files => serverLayerProblems(Object.keys(files), f => files[f]);

describe('the server layers (core ← hub ← activities)', () => {
  it('accepts a core that reads the chat’s messages, the hub reading the core, and an activity reading both', () => {
    expect(
      check({
        'rooms/room-voice.service.ts':
          "import { MessageStore } from '../messages/message-store.service.js';\nimport { RoomRt } from './room-rt.js';",
        'rooms/rooms.module.ts': "import { MessagesModule } from '../messages/messages.module.js';",
        'rooms/hub/room-hub.service.ts':
          "import { RoomRegistry } from '../room-registry.js';\nimport { Chat } from '../../chat/library.service.js';",
        'activities/wheel/wheel.service.ts': "import { RoomHub } from '../../rooms/hub/room-hub.service.js';",
        'realtime/socket-types.ts': "import type { Account } from '../accounts/accounts.service.js';",
      }),
    ).toEqual([]);
  });

  it('refuses the core naming the hub, an activity, a deck module or the chat', () => {
    const p = check({
      'rooms/room-events.ts':
        "import { Presence } from './hub/presence.service.js';\nimport { W } from '../activities/wheel/wheel.service.js';\nimport { D } from '../decks/decks.service.js';\nimport { L } from '../chat/library.service.js';",
    });
    expect(p).toHaveLength(4);
    expect(p[0]).toContain('rooms/room-events.ts:1: the rooms’ core (rooms/) imports rooms/hub/presence.service.ts');
    expect(p.join('\n')).toMatch(/activities\/wheel.*\n.*decks\/decks.*\n.*chat\/library/);
  });

  it('refuses the hub naming an activity, and the socket types naming the rooms', () => {
    const p = check({
      'rooms/hub/admin-notices.service.ts':
        "import type { ProposalEvent } from '../../activities/proposals/events.js';",
      'realtime/socket-server.ts': "import type { RoomRt } from '../rooms/room-rt.js';",
    });
    expect(p).toHaveLength(2);
    expect(p[0]).toContain('the rooms’ hub');
    expect(p[1]).toContain('the Socket.IO server’s types');
  });

  it('keeps the messages below the chat, the activities and the hub', () => {
    expect(
      check({
        'messages/message-store.service.ts':
          "import { RoomStore } from '../rooms/room-store.service.js';\nimport { Db } from '../db/db.module.js';",
      }),
    ).toEqual([]);
    const p = check({
      'messages/view-batch.ts':
        "import { L } from '../chat/library.service.js';\nimport { P } from '../activities/poll/x.js';\nimport { H } from '../rooms/hub/presence.service.js';",
    });
    expect(p).toHaveLength(3);
    expect(p[0]).toContain('the messages (messages/) imports chat/library.service.ts');
  });

  it('leaves comments and other packages alone, and reports a multi-line import at its first line', () => {
    expect(
      check({
        'rooms/votes.service.ts': "// see ../activities/x.js\n/* import '../hub/y.js' */\nimport { a } from 'zod';",
      }),
    ).toEqual([]);
    expect(check({ 'rooms/x.ts': "import {\n  a,\n} from '../activities/a/a.js';" })[0]).toContain('rooms/x.ts:1:');
  });

  it('holds on the real tree without an exception', () => {
    expect(EXCEPTIONS).toEqual([]);
  });
});
