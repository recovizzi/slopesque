// A room's chat as it is played (openspec: chat-activity): a player's message, picture or GIF sent to everyone, its
// first link's preview after it, the reactions; who its text mentions (openspec: add-mentions), checked against the
// room's members and kept in its data, with the participants of the activity frozen for an « @activity »; its
// author's edits within 5 minutes (openspec: add-message-edit). The room's own lines (system) are RoomVoice's `say`.
import { Injectable, Logger } from '@nestjs/common';
import { findLinks } from '@slopesque/engines';
import {
  checkMentions,
  editCheck,
  mentionsOf,
  participantsOf,
  type GifRef,
  type Mention,
  type MentionClaim,
  type MentionData,
  type MessageView,
} from '@slopesque/shared';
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
import { MessageStore } from '../messages/message-store.service.js';

@Injectable()
export class ChatRoom {
  private readonly log = new Logger('Chat');

  constructor(
    private readonly chat: MessageStore,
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
  async mentions(rt: RoomRt, from: string, text: string, claims: readonly MentionClaim[]): Promise<MessageData | null> {
    const r = await this.checked(rt, from, text, claims);
    return r.mentions.length ? { ...r } : null;
  }
  /** The mentions checked, and the participants frozen for an « @activity »: `frozen`, those an edited message froze
   *  when it was sent (kept: frozen at send time), else those of now. */
  private async checked(
    rt: RoomRt,
    from: string,
    text: string,
    claims: readonly MentionClaim[],
    frozen: readonly string[] = [],
  ): Promise<MentionData> {
    if (!claims.length || !text) return { mentions: [] };
    const names = new Map((await this.members.list(rt)).map(m => [m.id, m.name]));
    const participants = frozen.length
      ? frozen
      : this.activities.participants(rt).filter(id => id !== from && names.has(id));
    const r = checkMentions(text, claims, names, participants);
    if ('stranger' in r) throw new UserError("Ce joueur n'est pas dans le salon.");
    return r;
  }

  /** The message a player answers: never a proposition's line (add-proposals-app: it is not quoted as a message). */
  private async answerable(rt: RoomRt, replyTo: number | null) {
    if (replyTo !== null && (await this.chat.find(rt.room.id, replyTo))?.kind === 'proposal')
      throw new UserError('Cette ligne ne peut pas être citée.');
  }

  /** A player's message (and the message it answers). */
  async post(rt: RoomRt, from: string, text: string, replyTo: number | null, claims: readonly MentionClaim[]) {
    await this.answerable(rt, replyTo);
    const data = await this.mentions(rt, from, text, claims);
    return this.publish(rt, await this.chat.send({ roomId: rt.room.id, authorId: from, text, replyTo, data }), text);
  }

  /** A picture in the chat, with what was written with it (and the message it answers). */
  async sendPicture(
    rt: RoomRt,
    from: string,
    kind: 'image' | 'sticker',
    pic: MediaRow,
    replyTo: number | null,
    text: string,
    claims: readonly MentionClaim[],
  ) {
    await this.answerable(rt, replyTo);
    const data = await this.mentions(rt, from, text, claims);
    await this.publish(rt, await this.chat.sendMedia(rt.room.id, from, kind, pic, { replyTo, text, data }), text);
  }

  async sendGif(
    rt: RoomRt,
    from: string,
    gif: GifRef,
    replyTo: number | null,
    text: string,
    claims: readonly MentionClaim[],
  ) {
    await this.answerable(rt, replyTo);
    const data = await this.mentions(rt, from, text, claims);
    await this.publish(rt, await this.chat.sendGif(rt.room.id, from, gif, { replyTo, text, data }), text);
  }

  /** A message sent: everyone gets it, then the preview of its first link follows. */
  private publish(rt: RoomRt, message: MessageView, text: string) {
    this.events.emit(rt, { type: 'message-added', message });
    this.preview(rt, message.id, text);
    return message;
  }

  /** My message edited (openspec: add-message-edit): mine, a text or a picture (with or without a text), less than 5
   *  minutes after it was sent by the server's clock; its mentions checked again and replaced (an « @activity » keeps
   *  the participants frozen when it was sent, or freezes those of now when the edit adds the first one); its preview
   *  kept for the same first link, else looked for again; `removeMedia`: its picture taken off (never replaced), the
   *  message left without a text then the line « Image retirée ». Empty only with a picture. Everyone gets the message
   *  in its place and the quote its replies now show. The same text and mentions, nothing taken off: nothing changes. */
  async edit(rt: RoomRt, me: string, id: number, text: string, claims: readonly MentionClaim[], removeMedia: boolean) {
    const m = await this.chat.find(rt.room.id, id);
    if (!m) throw new UserError("Ce message n'existe plus.");
    if (m.kind === 'doc') throw new UserError("Un document se modifie dans l'application Texte riche.");
    const check = editCheck({ from: m.authorId, kind: m.kind, at: m.createdAt.getTime() }, me, Date.now());
    if (check === 'not-mine') throw new UserError('Tu ne peux modifier que tes messages.');
    if (check === 'kind') throw new UserError('Ce message ne peut pas être modifié.');
    if (check === 'late') throw new UserError('Ce message ne peut plus être modifié.');
    const picture = m.kind === 'media';
    if (removeMedia && !picture) throw new UserError("Ce message n'a pas d'image à retirer.");
    if (!text && !picture) throw new UserError('Le message ne peut pas être vide.');
    const mentioned = await this.checked(rt, me, text, claims, participantsOf(m.data));
    const same = (a: Mention[], b: Mention[]) => JSON.stringify(a) === JSON.stringify(b);
    if (!removeMedia && text === m.text && same(mentioned.mentions, mentionsOf(m.data))) return;
    const link = (t: string) => findLinks(t)[0]?.href ?? null;
    const keepPreview = link(text) === link(m.text);
    const { message, quote } = await this.chat.edit(m, text, mentioned, keepPreview, removeMedia);
    this.events.emit(rt, { type: 'message-edited', message, quote });
    if (!keepPreview) this.preview(rt, id, text);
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
      const updated = await this.chat.setPreview(id, p, text);
      if (updated && this.rooms.isLive(rt)) this.events.emit(rt, { type: 'message-updated', message: updated });
    });
  }
}
