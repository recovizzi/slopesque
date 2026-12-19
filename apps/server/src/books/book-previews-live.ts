// The rooms being played see a book's previews go (book-publish « Les aperçus de Slopesque suivent le livre »): each
// `book-previews-gone` notice (BookPreviews, from the server or the console) sends the room's messages again, without
// their preview, as a link's preview arrives (`message-updated`). A room nobody plays has nothing to hear: its
// messages are already right in the database.
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { PreviewDrops } from '../messages/preview-drops.js';
import { AdminNoticeBus } from '../rooms/admin-notice-bus.js';
import { RoomEvents } from '../rooms/room-events.js';
import { RoomRegistry } from '../rooms/room-registry.js';
import { safely } from '../rooms/safely.js';

@Injectable()
export class BookPreviewsLive implements OnModuleInit {
  private readonly log = new Logger('Livres');

  constructor(
    private readonly bus: AdminNoticeBus,
    private readonly rooms: RoomRegistry,
    private readonly events: RoomEvents,
    private readonly drops: PreviewDrops,
  ) {}

  onModuleInit() {
    this.bus.on('book-previews-gone', ({ roomId, ids }) => {
      const rt = this.rooms.get(roomId);
      if (!rt) return;
      return safely(this.log, this.rooms, rt, "the previews of a book's address gone", async () => {
        for (const message of await this.drops.views(roomId, ids))
          if (this.rooms.isLive(rt)) this.events.emit(rt, { type: 'message-updated', message });
      });
    });
  }
}
