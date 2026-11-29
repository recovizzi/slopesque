// A room's chat as it is played (openspec: chat-activity): a player's message, picture or GIF sent to everyone, its
// first link's preview after it, the reactions; who its text mentions (openspec: add-mentions), checked against the
// room's members and kept in its data, with the participants of the activity frozen for an « @activity ». The room's own lines (system) are RoomVoice's `say`.
import { Injectable, Logger } from '@nestjs/common';
import { checkMentions, type GifRef, type MentionClaim } from '@slopesque/shared';
import type { MessageData } from '../db/schema.js';
import type { MediaRow } from '../media/media.service.js';
import { PreviewService } from '../external/preview.service.js';
import { UserError } from '../errors.js';
import { Activities } from '../rooms/activities.service.js';
import { RoomEvents } from '../rooms/room-events.js';
import { RoomMembers } from '../rooms/room-members.service.js';
import { RoomRegistry } from '../rooms/room-registry.js';
import type { RoomRt } from '../rooms/room-rt.js';
import { safely } from '../rooms/safely.js';
import { ChatService } from './chat.service.js';

@Injectable()
export class ChatRoom {
  private readonly log = new Logger('Chat');

  constructor(
    private readonly chat: ChatService,
    private readonly rooms: RoomRegistry,
    private readonly events: RoomEvents,
    private readonly previews: PreviewService,
    private readonly members: RoomMembers,
    private readonly activities: Activities,
  ) {}

  /** What `from`'s message keeps of the mentions claimed with it: those that read « @ » and a member's current name,
   *  or « @everyone » / « @activity », at their place (the client's offsets are only a hint); a claim of someone who
   *  is not a member of the room refuses the message. An « @activity » freezes who takes part in the activity now,
   *  `from` left out (none: it is dropped). Null when none is kept. */
  async mentions(
    rt: RoomRt,
    from: string,
    text: string,
    claims: readonly MentionClaim[] = [],
  ): Promise<MessageData | null> {
    if (!claims.length || !text) return null;
    const names = new Map((await this.members.list(rt)).map(m => [m.id, m.name]));
    const participants = this.activities.participants(rt).filter(id => id !== from && names.has(id));
    const r = checkMentions(text, claims, names, participants);
    if ('stranger' in r) throw new UserError("Ce joueur n'est pas dans le salon.");
    return r.mentions.length ? { ...r } : null;
  }

  /** A player's message (and the message it answers). */
  async post(rt: RoomRt, from: string, text: string, replyTo: number | null = null, claims?: MentionClaim[]) {
    const data = await this.mentions(rt, from, text, claims);
    const message = await this.chat.send(rt.room.id, from, text, replyTo, 'text', null, data);
    this.events.emit(rt, { type: 'message', message });
    this.preview(rt, message.id, text);
    return message;
  }

  /** A picture in the chat, with what was written with it (and the message it answers). */
  async sendPicture(
    rt: RoomRt,
    from: string,
    kind: 'image' | 'sticker',
    pic: MediaRow,
    replyTo: number | null = null,
    text = '',
    claims?: MentionClaim[],
  ) {
    const data = await this.mentions(rt, from, text, claims);
    const message = await this.chat.sendMedia(rt.room.id, from, kind, pic, { replyTo, text, data });
    this.events.emit(rt, { type: 'message', message });
    this.preview(rt, message.id, text);
  }

  async sendGif(
    rt: RoomRt,
    from: string,
    gif: GifRef,
    replyTo: number | null = null,
    text = '',
    claims?: MentionClaim[],
  ) {
    const data = await this.mentions(rt, from, text, claims);
    const message = await this.chat.sendGif(rt.room.id, from, gif, { replyTo, text, data });
    this.events.emit(rt, { type: 'message', message });
    this.preview(rt, message.id, text);
  }

  /** My reaction added, or removed when I had it. */
  async react(rt: RoomRt, me: string, id: number, emoji: string) {
    const r = await this.chat.react(rt.room.id, id, me, emoji);
    if (!r) throw new UserError("Ce message n'existe plus.");
    this.events.emit(rt, { type: 'reactions', id, reactions: r });
  }

  /** The first link's preview of a player's text, when its site gives one (it arrives after the message). */
  private preview(rt: RoomRt, id: number, text: string) {
    if (!text) return;
    void safely(this.log, this.rooms, rt, `the link preview of message ${id}`, async () => {
      const p = await this.previews.forText(text);
      if (!p) return;
      const updated = await this.chat.setPreview(id, p);
      if (updated && this.rooms.isLive(rt)) this.events.emit(rt, { type: 'message-updated', message: updated });
    });
  }
}
