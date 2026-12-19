// The rooms being played see what Slopesque shows of a book follow it (BookFollow): each `book-messages-changed`
// notice (from the server or the console) sends the room's messages again as they are now — a preview gone, a card
// updated or offline —, as a link's preview arrives (`message-updated`). A room nobody plays has nothing to hear: its
// messages are already right in the database.
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { PreviewDrops } from '../messages/preview-drops.js';
import { AdminNoticeBus } from '../rooms/admin-notice-bus.js';
import { RoomEvents } from '../rooms/room-events.js';
import { RoomRegistry } from '../rooms/room-registry.js';
import { safely } from '../rooms/safely.js';

@Injectable()
export class BookFollowLive implements OnModuleInit {
  private readonly log = new Logger('Livres');

  constructor(
    private readonly bus: AdminNoticeBus,
    private readonly rooms: RoomRegistry,
    private readonly events: RoomEvents,
    private readonly drops: PreviewDrops,
  ) {}

  onModuleInit() {
    this.bus.on('book-messages-changed', ({ roomId, ids }) => {
      const rt = this.rooms.get(roomId);
      if (!rt) return;
      return safely(this.log, this.rooms, rt, 'the messages of a book changed', async () => {
        for (const message of await this.drops.views(roomId, ids))
          if (this.rooms.isLive(rt)) this.events.emit(rt, { type: 'message-updated', message });
      });
    });
  }
}
