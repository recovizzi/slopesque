// The Texte riche documents of the chat (openspec: add-richtext-app): sent by any player from his app as a message of
// kind `doc`, edited by their author — 15 minutes after sending, or 15 minutes after he opened the edit (the server
// notes the opening: message-edit.ts docSaveCheck). The server judges everything (design decision 4): the document's
// shape (the intent's schema), its limits and links (checkDoc), its pictures (an image of the chat that still exists,
// a sticker of this room; a GIF's link checked by the schema), its mentions (members of the room, written with their
// current names; an « @activity » freezes who takes part, kept through an edit). Its images live a week more from each
// sending or save.
import { Injectable } from '@nestjs/common';
import {
  checkDoc,
  checkMentions,
  docMedia,
  docSaveCheck,
  docText,
  DOC_EDIT_WINDOW,
  editCheck,
  mentionsOf,
  participantsOf,
  type MentionData,
  type RichDoc,
} from '@slopesque/shared';
import { ChatService } from '../../chat/chat.service.js';
import { RoomLibrary } from '../../chat/library.service.js';
import type { MessageData } from '../../db/schema.js';
import { UserError } from '../../errors.js';
import { MediaService } from '../../media/media.service.js';
import { Activities } from '../../rooms/activities.service.js';
import { RoomEvents } from '../../rooms/room-events.js';
import { RoomMembers } from '../../rooms/room-members.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { relabel, Stranger } from './relabel.js';

const GONE = "Ce document n'existe plus.";
const LATE = 'Ce document ne peut plus être modifié.';
const NOT_MINE = 'Tu ne peux modifier que tes documents.';

@Injectable()
export class ChatDocs {
  constructor(
    private readonly chat: ChatService,
    private readonly library: RoomLibrary,
    private readonly media: MediaService,
    private readonly members: RoomMembers,
    private readonly activities: Activities,
    private readonly events: RoomEvents,
  ) {}

  /** A player sends a document into the chat: its message, for everyone. */
  async post(rt: RoomRt, me: string, doc: RichDoc) {
    const { text, data, images } = await this.prepare(rt, me, doc, []);
    const message = await this.chat.sendDoc(rt.room.id, me, text, data);
    await this.media.renew(images);
    this.events.emit(rt, { type: 'message', message });
    return { id: message.id };
  }

  /** My document's edit opened: within its 15 minutes, noted now (the save accepted 15 minutes from now); after them,
   *  an opening still running is given back as it is. */
  async open(rt: RoomRt, me: string, id: number) {
    const m = await this.mine(rt, me, id);
    const now = Date.now(),
      opened = m.editOpenedAt?.getTime() ?? null;
    if (editCheck({ from: m.authorId, kind: m.kind, at: m.createdAt.getTime() }, me, now) === 'ok') {
      await this.chat.openDoc(id);
      return { until: now + DOC_EDIT_WINDOW };
    }
    if (opened !== null && now - opened < DOC_EDIT_WINDOW) return { until: opened + DOC_EDIT_WINDOW };
    throw new UserError(LATE);
  }

  /** My document saved: everyone gets it in its place (and the quote its replies show). The same document: nothing. */
  async edit(rt: RoomRt, me: string, id: number, doc: RichDoc) {
    const m = await this.mine(rt, me, id);
    const at = m.createdAt.getTime(),
      opened = m.editOpenedAt?.getTime() ?? null;
    if (docSaveCheck({ from: m.authorId, kind: m.kind, at }, me, Date.now(), opened) !== 'ok')
      throw new UserError(LATE);
    const { text, data, images } = await this.prepare(rt, me, doc, participantsOf(m.data));
    const before = m.data as MessageData;
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    if (same(data.doc, before.doc) && same(mentionsOf(data), mentionsOf(before))) return null;
    const { message, quote } = await this.chat.editDoc(id, text, data);
    await this.media.renew(images);
    this.events.emit(rt, { type: 'message-edited', message, quote });
    return null;
  }

  /** My document of this room, as stored. */
  private async mine(rt: RoomRt, me: string, id: number) {
    const m = await this.chat.find(rt.room.id, id);
    if (!m) throw new UserError(GONE);
    if (m.kind !== 'doc') throw new UserError('Ce message ne peut pas être modifié.');
    if (m.authorId !== me) throw new UserError(NOT_MINE);
    return m;
  }

  /** The document checked (limits, links, pictures, mentions), as kept: its whole text, its data, its images. `frozen`:
   *  the participants an edited document froze when it was sent. */
  private async prepare(rt: RoomRt, me: string, raw: RichDoc, frozen: readonly string[]) {
    const refused = checkDoc(raw);
    if (refused) throw new UserError(refused);
    const media = docMedia(raw);
    const images = media.filter(x => x.kind === 'image').map(x => x.ref!);
    for (const id of new Set(images)) {
      const row = await this.media.get(id);
      if (!row || row.usage !== 'chat')
        throw new UserError("Une image du document n'est plus disponible : remplace-la.");
    }
    for (const id of new Set(media.filter(x => x.kind === 'sticker').map(x => x.ref!)))
      if (!(await this.library.sticker(rt, id))) throw new UserError("Ce sticker n'existe plus.");
    const names = new Map((await this.members.list(rt)).map(x => [x.id, x.name]));
    let doc: RichDoc;
    try {
      doc = relabel(raw, names);
    } catch (e) {
      if (e instanceof Stranger) throw new UserError("Ce joueur n'est pas dans le salon.");
      throw e;
    }
    const { text, claims } = docText(doc);
    const participants = frozen.length
      ? frozen
      : this.activities.participants(rt).filter(id => id !== me && names.has(id));
    const checked = checkMentions(text, claims, names, participants) as MentionData;
    const data: MessageData = { doc, ...(checked.mentions.length ? checked : {}) };
    return { text, data, images: [...new Set(images)] };
  }
}
