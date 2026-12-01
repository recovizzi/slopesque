// A poll as written by a player (openspec: poll-activity, add-poll-app), checked and made ready to show, for the
// activity (`poll:publish`, its host) and for the chat (`poll:post`, any player): its question and choices, each
// choice's picture found where it lives (an image uploaded for the poll, a sticker of the room, a GIF's link).
import { Injectable } from '@nestjs/common';
import { Poll } from '@slopesque/engines';
import type { Intent, PollPicView, PollView } from '@slopesque/shared';
import { RoomLibrary } from '../../chat/library.service.js';
import { UserError } from '../../errors.js';
import { MediaService } from '../../media/media.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';

/** What both intents say of the poll itself. */
export type PollDraftIntent = Pick<Intent<'poll:publish'>, 'kind' | 'question' | 'choices' | 'pics'>;
export type ShownPoll = NonNullable<PollView['poll']>;

@Injectable()
export class PollDrafts {
  constructor(
    private readonly media: MediaService,
    private readonly library: RoomLibrary,
  ) {}

  /** The poll ready to show: no choices for free answers, pictures for « Choix définis » only; refused without its
   *  question or a choice (2 at least). */
  async build(rt: RoomRt, v: PollDraftIntent): Promise<ShownPoll> {
    const choices = v.kind === 'free' ? [] : v.choices;
    const pics: (PollPicView | null)[] = [];
    if (v.kind === 'choices') for (let i = 0; i < choices.length; i++) pics.push(await this.pic(rt, v.pics[i]));
    const draft = { kind: v.kind, question: v.question, choices, pics };
    if (!Poll.ready(draft) || (v.kind !== 'free' && choices.length < Poll.MIN_CHOICES)) {
      throw new UserError('Il manque la question ou un choix.');
    }
    return draft;
  }

  /** Its uploaded pictures are not swept before the poll's end. */
  async keep(v: PollDraftIntent, ms: number) {
    await this.media.keepFor(
      v.pics.flatMap(x => (x && 'mediaId' in x ? [x.mediaId] : [])),
      ms,
    );
  }

  private async pic(rt: RoomRt, p: PollDraftIntent['pics'][number] | undefined): Promise<PollPicView | null> {
    if (!p) return null;
    if ('gif' in p) return { kind: 'gif', src: p.gif.url, w: p.gif.w, h: p.gif.h }; // a link to its provider, as in the chat
    if ('mediaId' in p) {
      const m = await this.media.picture(p.mediaId, 'poll');
      return { kind: 'image', src: this.media.url(m.id), w: m.width, h: m.height };
    }
    const st = await this.library.sticker(rt, p.stickerId);
    return st ? { kind: 'sticker', ...st } : null;
  }
}
