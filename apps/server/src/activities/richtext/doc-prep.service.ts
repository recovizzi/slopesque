// A Texte riche document checked and made ready to keep (openspec: add-richtext-app design decision 4,
// add-proposals-app design decision 7), for every host of the document — the chat's documents, the Propositions: its
// limits and links (checkDoc), its images (a picture of the host's usage that still exists), its stickers (of this
// room), its mentions (members of the room, written with their current names; « @everyone » / « @activity » only where
// the host allows them, an « @activity » freezing who takes part).
import { Injectable } from '@nestjs/common';
import {
  checkDoc,
  checkMentions,
  docMedia,
  docText,
  SPECIAL_MENTIONS,
  type MentionData,
  type RichDoc,
} from '@slopesque/shared';
import { RoomLibrary } from '../../chat/library.service.js';
import { UserError } from '../../errors.js';
import { MediaService } from '../../media/media.service.js';
import { Activities } from '../../rooms/activities.service.js';
import { RoomMembers } from '../../rooms/room-members.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { relabel, Stranger } from './relabel.js';

/** What a host accepts in a document: the usage of its images, whether « @everyone » and « @activity » are allowed,
 *  and (an edit) the participants the document froze when it was sent. */
export interface DocRules {
  usage: 'chat' | 'proposal';
  special: boolean;
  frozen?: readonly string[];
}

/** A picture the document shows: its `ref` in the document, its stored picture's id (a sticker: its media's). */
export interface DocPictureRef {
  ref: string;
  mediaId: string;
}

/** A document ready to keep: its whole text (title, blocks, mentions: docText), its mentions checked (and the frozen
 *  participants), its images' ids and every picture it shows. */
export interface PreparedDoc {
  doc: RichDoc;
  text: string;
  mentions: MentionData;
  images: string[];
  pictures: DocPictureRef[];
}

const SPECIAL: readonly string[] = SPECIAL_MENTIONS;

@Injectable()
export class DocPrep {
  constructor(
    private readonly library: RoomLibrary,
    private readonly media: MediaService,
    private readonly members: RoomMembers,
    private readonly activities: Activities,
  ) {}

  /** `raw`, sent by `me` in this room, checked under the host's `rules` (a refusal said in French), as it is kept. */
  async prepare(rt: RoomRt, me: string, raw: RichDoc, rules: DocRules): Promise<PreparedDoc> {
    const refused = checkDoc(raw);
    if (refused) throw new UserError(refused);
    const media = docMedia(raw);
    const images = [...new Set(media.filter(x => x.kind === 'image').map(x => x.ref!))];
    for (const id of images) {
      const row = await this.media.get(id);
      if (!row || row.usage !== rules.usage)
        throw new UserError("Une image du document n'est plus disponible : remplace-la.");
    }
    const pictures: DocPictureRef[] = images.map(id => ({ ref: id, mediaId: id }));
    for (const id of new Set(media.filter(x => x.kind === 'sticker').map(x => x.ref!))) {
      const mediaId = await this.library.stickerMedia(rt, id);
      if (!mediaId) throw new UserError("Ce sticker n'existe plus.");
      pictures.push({ ref: id, mediaId });
    }
    const names = new Map((await this.members.list(rt)).map(x => [x.id, x.name]));
    let doc: RichDoc;
    try {
      doc = relabel(raw, names);
    } catch (e) {
      if (e instanceof Stranger) throw new UserError("Ce joueur n'est pas dans le salon.");
      throw e;
    }
    const { text, claims } = docText(doc);
    if (!rules.special && claims.some(c => 'special' in c))
      throw new UserError(`${SPECIAL.map(w => `@${w}`).join(' et ')} ne sont pas permis ici.`);
    const frozen = rules.frozen ?? [];
    const participants = !rules.special
      ? []
      : frozen.length
        ? frozen
        : this.activities.participants(rt).filter(id => id !== me && names.has(id));
    const mentions = checkMentions(text, claims, names, participants) as MentionData;
    return { doc, text, mentions, images, pictures };
  }
}
