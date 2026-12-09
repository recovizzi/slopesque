// The room's own lines in the chat (openspec: chat-activity): « X rejoint le salon. », a round cancelled, a result…
// written as system messages and sent to the room. A line belongs to the activity being played (shown during its
// session only) unless it is general.
import { Injectable } from '@nestjs/common';
import { MessageStore } from '../messages/message-store.service.js';
import type { MessageData } from '../db/schema.js';
import { RoomEvents } from './room-events.js';
import type { RoomRt } from './room-rt.js';
import { scopeOf } from './room-rules.js';

@Injectable()
export class RoomVoice {
  constructor(
    private readonly chat: MessageStore,
    private readonly events: RoomEvents,
  ) {}

  /** `data`: what the line keeps besides its text (`literal`: its ranges shown as plain text, add-stickers-app). */
  async say(rt: RoomRt, text: string, general = false, data: MessageData | null = null) {
    const message = await this.chat.send({
      roomId: rt.room.id,
      authorId: null,
      text,
      kind: 'system',
      scope: general ? null : scopeOf(rt),
      data,
    });
    this.events.emit(rt, { type: 'message-added', message });
    return message;
  }
}
