// A room's own pictures (openspec: chat-activity, add-stickers-app): its sticker library and its custom emoji — 60
// and 100 at most, one more refused (never one taken out unsaid), every player of the room free to rename an emoji or
// to delete either —, and each player's photo. A picture nothing uses any more is deleted at once (MediaService.sweep);
// what a rename or a deletion changes in the chat is ChatRewrites'.
import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import {
  LIBRARY_LIMITS,
  withLiterals,
  type EmojiView,
  type LibraryItem,
  type MentionClaim,
  type StickerView,
} from '@slopesque/shared';
import type { Account } from '../accounts/accounts.service.js';
import { DB, type Db } from '../db/db.module.js';
import { customEmoji, media, stickers } from '../db/schema.js';
import { MediaService, type MediaRow } from '../media/media.service.js';
import { UserError } from '../errors.js';
import { RoomEvents } from '../rooms/room-events.js';
import { RoomMembers } from '../rooms/room-members.service.js';
import { RoomVoice } from '../rooms/room-voice.service.js';
import type { RoomRt } from '../rooms/room-rt.js';
import { ChatRewrites } from './chat-rewrites.service.js';
import { ChatRoom } from './chat-room.service.js';

type Kept = { id: string; addedBy: string | null; createdAt: Date; updatedBy: string | null; updatedAt: Date | null };
/** A picture of the library as the room sees it. */
const item = (r: Kept, m: MediaRow): LibraryItem => ({
  id: r.id,
  w: m.width,
  h: m.height,
  bytes: m.bytes,
  animated: m.animated,
  by: r.addedBy,
  at: r.createdAt.getTime(),
  updatedBy: r.updatedBy,
  updatedAt: r.updatedAt?.getTime() ?? null,
});
const { stickers: MAX_STICKERS, emoji: MAX_EMOJI } = LIBRARY_LIMITS;
const FULL = {
  stickers: `La bibliothèque est pleine : ${MAX_STICKERS} stickers sur ${MAX_STICKERS}. Supprime un sticker pour en ajouter un autre.`,
  emoji: `La bibliothèque est pleine : ${MAX_EMOJI} emoji sur ${MAX_EMOJI}. Supprime un emoji pour en ajouter un autre.`,
};
const isUniqueViolation = (e: unknown) =>
  [(e as { code?: string }).code, (e as { cause?: { code?: string } }).cause?.code].includes('23505');

@Injectable()
export class RoomLibrary {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly media: MediaService,
    private readonly events: RoomEvents,
    private readonly chat: ChatRoom,
    private readonly rewrites: ChatRewrites,
    private readonly members: RoomMembers,
    private readonly voice: RoomVoice,
  ) {}

  // ---------------------------------------------------------------- stickers
  /** The room's stickers, the last used first (the chat's sticker panel). */
  async stickers(rt: RoomRt): Promise<StickerView[]> {
    const rows = await this.db
      .select({ s: stickers, m: media })
      .from(stickers)
      .innerJoin(media, eq(media.id, stickers.mediaId))
      .where(eq(stickers.roomId, rt.room.id))
      .orderBy(desc(stickers.usedAt));
    return rows.map(({ s, m }) => ({ ...item(s, m), src: this.media.url(m.id) }));
  }

  /** A sticker of the room, as a picture (a choice of a poll), or null. */
  async sticker(rt: RoomRt, id: string) {
    const [st] = await this.db
      .select({ m: media })
      .from(stickers)
      .innerJoin(media, eq(media.id, stickers.mediaId))
      .where(and(eq(stickers.id, id), eq(stickers.roomId, rt.room.id)));
    return st ? { src: this.media.url(st.m.id), w: st.m.width, h: st.m.height } : null;
  }

  /** A sticker of the room: its picture's id (what a document keeps, add-proposals-app), or null. */
  async stickerMedia(rt: RoomRt, id: string): Promise<string | null> {
    const [st] = await this.db
      .select({ mediaId: stickers.mediaId })
      .from(stickers)
      .where(and(eq(stickers.id, id), eq(stickers.roomId, rt.room.id)));
    return st?.mediaId ?? null;
  }

  /** A picture added to the room's library (the same picture once: it is then the last used), refused past
   *  LIBRARY_LIMITS — written, then counted, so two players adding at once can't pass it. */
  async addSticker(rt: RoomRt, me: string, pic: MediaRow, send: boolean) {
    const [same] = await this.db
      .select()
      .from(stickers)
      .where(and(eq(stickers.roomId, rt.room.id), eq(stickers.mediaId, pic.id)));
    if (same) await this.db.update(stickers).set({ usedAt: new Date() }).where(eq(stickers.id, same.id));
    else {
      const [row] = await this.db
        .insert(stickers)
        .values({ roomId: rt.room.id, mediaId: pic.id, addedBy: me })
        .returning();
      if ((await this.db.$count(stickers, eq(stickers.roomId, rt.room.id))) > MAX_STICKERS) {
        await this.db.delete(stickers).where(eq(stickers.id, row!.id));
        await this.media.sweep([pic.id]);
        throw new UserError(FULL.stickers);
      }
    }
    const lib = await this.stickers(rt);
    this.events.emit(rt, { type: 'stickers', stickers: lib });
    if (send) await this.chat.sendPicture(rt, me, 'sticker', pic, null, '', []);
    return lib.find(x => x.src === this.media.url(pic.id)) ?? lib[0]!;
  }

  async sendSticker(
    rt: RoomRt,
    me: string,
    id: string,
    replyTo: number | null,
    text: string,
    claims: readonly MentionClaim[],
  ) {
    const [s] = await this.db
      .select()
      .from(stickers)
      .where(and(eq(stickers.id, id), eq(stickers.roomId, rt.room.id)));
    if (!s) throw new UserError("Ce sticker n'existe plus.");
    await this.db.update(stickers).set({ usedAt: new Date() }).where(eq(stickers.id, id));
    this.events.emit(rt, { type: 'stickers', stickers: await this.stickers(rt) });
    await this.chat.sendPicture(rt, me, 'sticker', (await this.media.get(s.mediaId))!, replyTo, text, claims);
  }

  /** Deleted by any player: gone from the library and from the room's messages (« Sticker plus disponible »), its
   *  picture deleted when nothing else keeps it (another room may). No line in the chat. */
  async removeSticker(rt: RoomRt, id: string) {
    const [s] = await this.db
      .delete(stickers)
      .where(and(eq(stickers.id, id), eq(stickers.roomId, rt.room.id)))
      .returning();
    if (!s) throw new UserError("Ce sticker n'existe plus.");
    this.events.emit(rt, { type: 'stickers', stickers: await this.stickers(rt) });
    await this.rewrites.detachSticker(rt, s.mediaId, s.id);
    await this.media.sweep([s.mediaId]);
  }

  // ---------------------------------------------------------------- custom emoji
  /** The room's emoji, the oldest first. */
  async emoji(rt: RoomRt): Promise<EmojiView[]> {
    const rows = await this.db
      .select({ e: customEmoji, m: media })
      .from(customEmoji)
      .innerJoin(media, eq(media.id, customEmoji.mediaId))
      .where(eq(customEmoji.roomId, rt.room.id))
      .orderBy(customEmoji.createdAt);
    return rows.map(({ e, m }) => ({ ...item(e, m), name: e.name, url: this.media.url(m.id) }));
  }

  async addEmoji(rt: RoomRt, me: Account, name: string, pic: MediaRow) {
    const [row] = await this.db
      .insert(customEmoji)
      .values({ roomId: rt.room.id, name, mediaId: pic.id, addedBy: me.id })
      .onConflictDoNothing()
      .returning();
    if (!row) throw new UserError(`:${name}: existe déjà dans le salon.`);
    if ((await this.db.$count(customEmoji, eq(customEmoji.roomId, rt.room.id))) > MAX_EMOJI) {
      await this.db.delete(customEmoji).where(eq(customEmoji.id, row.id));
      await this.media.sweep([pic.id]);
      throw new UserError(FULL.emoji);
    }
    this.events.emit(rt, { type: 'emoji', emoji: await this.emoji(rt) });
    await this.voice.say(rt, `${me.name} a ajouté l'emoji :${name}: pour tout le salon.`, true);
  }

  /** Renamed by any player: its uses in the chat follow (messages, reactions), and the chat says it — both names as
   *  plain text, never pictures (openspec add-stickers-app, design decision 6). */
  async renameEmoji(rt: RoomRt, me: Account, id: string, name: string) {
    const e = await this.findEmoji(rt, id);
    if (e.name === name) return;
    const taken = () => new UserError(`:${name}: existe déjà dans le salon.`);
    if (await this.db.$count(customEmoji, and(eq(customEmoji.roomId, rt.room.id), eq(customEmoji.name, name))))
      throw taken();
    try {
      await this.db
        .update(customEmoji)
        .set({ name, updatedBy: me.id, updatedAt: new Date() })
        .where(eq(customEmoji.id, id));
    } catch (err) {
      throw isUniqueViolation(err) ? taken() : err;
    }
    this.events.emit(rt, { type: 'emoji', emoji: await this.emoji(rt) });
    await this.rewrites.renameEmoji(rt, e.name, name);
    const said = withLiterals([`${me.name} a renommé `, { literal: `:${e.name}:` }, ' en ', { literal: `:${name}:` }]);
    await this.voice.say(rt, said.text, true, { literal: said.literal });
  }

  /** Deleted by any player: its picture deleted; its uses in the chat become the text `:name:` (a new emoji of that
   *  name later shows there). The chat says it, the name as plain text. */
  async removeEmoji(rt: RoomRt, me: Account, id: string) {
    const e = await this.findEmoji(rt, id);
    await this.db.delete(customEmoji).where(eq(customEmoji.id, id));
    await this.media.sweep([e.mediaId]);
    this.events.emit(rt, { type: 'emoji', emoji: await this.emoji(rt) });
    const said = withLiterals([`${me.name} a supprimé l'emoji `, { literal: `:${e.name}:` }]);
    await this.voice.say(rt, said.text, true, { literal: said.literal });
  }

  private async findEmoji(rt: RoomRt, id: string) {
    const [e] = await this.db
      .select()
      .from(customEmoji)
      .where(and(eq(customEmoji.id, id), eq(customEmoji.roomId, rt.room.id)));
    if (!e) throw new UserError("Cet emoji n'existe plus.");
    return e;
  }

  // ---------------------------------------------------------------- photo
  /** My photo in this room (null: removed); the old one is deleted at once. */
  async setPhoto(rt: RoomRt, me: string, pic: MediaRow | null) {
    const before = await this.members.swapPhoto(rt.room.id, me, pic?.id ?? null);
    if (before && before !== pic?.id) await this.media.sweep([before]);
    await this.members.emit(rt, me);
  }
}
