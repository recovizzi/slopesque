// The chat's intents (openspec: chat-activity): messages, reactions, pictures (a ticket, then the upload over HTTP),
// GIF, stickers, emoji (added, renamed, deleted: add-stickers-app), my photo in the room.
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../realtime/socket-types.js';
import { AccountsService } from '../accounts/accounts.service.js';
import { GifService } from '../external/gif.service.js';
import { MediaService } from '../media/media.service.js';
import { IntentRunner, SLOW_DOWN } from '../realtime/intent-runner.js';
import { RoomRegistry } from '../rooms/room-registry.js';
import { ChatRoom } from './chat-room.service.js';
import { MessageStore } from '../messages/message-store.service.js';
import { RoomLibrary } from './library.service.js';

const SLOW_GIFS = 'Doucement : trop de recherches de GIF.';

@WebSocketGateway()
export class ChatGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly rooms: RoomRegistry,
    private readonly chat: MessageStore,
    private readonly room: ChatRoom,
    private readonly library: RoomLibrary,
    private readonly media: MediaService,
    private readonly gifs: GifService,
    private readonly accounts: AccountsService,
  ) {}

  @SubscribeMessage('chat:history')
  history(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'chat:history', b, (v, rt, me) =>
      this.chat.page(rt.room.id, rt.room.createdAt, me.id, v.before),
    );
  }

  @SubscribeMessage('chat:send')
  send(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'chat:send', b, async (v, rt, me) => {
      await this.intents.limit(s, 'messages', SLOW_DOWN.messages);
      await this.room.post(rt, me.id, v.text, v.replyTo ?? null, v.mentions);
      return null;
    });
  }

  @SubscribeMessage('chat:edit')
  edit(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'chat:edit', b, async (v, rt, me) => {
      await this.intents.limit(s, 'messages', SLOW_DOWN.messages);
      await this.room.edit(rt, me.id, v.id, v.text, v.mentions, v.removeMedia ?? false);
      return null;
    });
  }

  @SubscribeMessage('chat:react')
  react(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'chat:react', b, async (v, rt, me) => {
      await this.intents.limit(s, 'reactions', SLOW_DOWN.reactions);
      await this.room.react(rt, me.id, v.id, v.emoji);
      return null;
    });
  }

  // ---------------------------------------------------------------- pictures, stickers, emoji, photo
  @SubscribeMessage('media:ticket')
  ticket(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('media:ticket', b, v => this.media.ticket(this.intents.me(s).id, v.usage));
  }

  @SubscribeMessage('chat:media')
  chatMedia(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('chat:media', b, async v => {
      await this.intents.limit(s, 'messages', SLOW_DOWN.messages);
      const pic = await this.media.picture(v.mediaId, 'chat');
      await this.room.sendPicture(
        this.rooms.roomOf(s),
        this.intents.me(s).id,
        'image',
        pic,
        v.replyTo ?? null,
        v.text ?? '',
        v.mentions,
      );
      return null;
    });
  }

  @SubscribeMessage('chat:gif')
  chatGif(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('chat:gif', b, async v => {
      await this.intents.limit(s, 'messages', SLOW_DOWN.messages);
      await this.room.sendGif(
        this.rooms.roomOf(s),
        this.intents.me(s).id,
        v.gif,
        v.replyTo ?? null,
        v.text ?? '',
        v.mentions,
      );
      return null;
    });
  }

  @SubscribeMessage('sticker:add')
  stickerAdd(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('sticker:add', b, async v => {
      const pic = await this.media.picture(v.mediaId, 'sticker');
      return this.library.addSticker(this.rooms.roomOf(s), this.intents.me(s).id, pic, v.send);
    });
  }

  @SubscribeMessage('sticker:send')
  stickerSend(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('sticker:send', b, async v => {
      await this.intents.limit(s, 'messages', SLOW_DOWN.messages);
      await this.library.sendSticker(
        this.rooms.roomOf(s),
        this.intents.me(s).id,
        v.id,
        v.replyTo ?? null,
        v.text ?? '',
        v.mentions,
      );
      return null;
    });
  }

  @SubscribeMessage('sticker:remove')
  stickerRemove(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'sticker:remove', b, (v, rt) => this.library.removeSticker(rt, v.id));
  }

  @SubscribeMessage('emoji:rename')
  emojiRename(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'emoji:rename', b, (v, rt, me) => this.library.renameEmoji(rt, me, v.id, v.name));
  }

  @SubscribeMessage('emoji:remove')
  emojiRemove(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'emoji:remove', b, (v, rt, me) => this.library.removeEmoji(rt, me, v.id));
  }

  @SubscribeMessage('emoji:add')
  emojiAdd(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('emoji:add', b, async v => {
      const pic = await this.media.picture(v.mediaId, 'emoji');
      await this.library.addEmoji(this.rooms.roomOf(s), this.intents.me(s), v.name, pic);
      return null;
    });
  }

  @SubscribeMessage('photo:set')
  photo(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('photo:set', b, async v => {
      const pic = v.mediaId ? await this.media.picture(v.mediaId, 'photo') : null;
      await this.library.setPhoto(this.rooms.roomOf(s), this.intents.me(s).id, pic);
      return null;
    });
  }

  // ---------------------------------------------------------------- GIF
  @SubscribeMessage('gif:search')
  gifSearch(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('gif:search', b, async v => {
      await this.intents.limit(s, 'gifs', SLOW_GIFS);
      return this.gifs.page(v.q, v.page, v.provider);
    });
  }

  @SubscribeMessage('gif:trending')
  gifTrending(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('gif:trending', b, async v => {
      await this.intents.limit(s, 'gifs', SLOW_GIFS);
      return this.gifs.page(null, v.page, v.provider);
    });
  }

  @SubscribeMessage('gif:favorites')
  gifFavorites(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('gif:favorites', b, v =>
      this.accounts.saveGifFavorites(this.intents.me(s).id, v.favorites),
    );
  }
}
