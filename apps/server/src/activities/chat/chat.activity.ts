// The chat as an activity (openspec: chat-activity): the room with nothing else played. It has no round of its own
// (its messages are the chat module's, src/chat): only its name, for the chat's notices (« passe à Chat »).
import { Injectable } from '@nestjs/common';
import { ACTIVITY_NAMES } from '@slopesque/shared';
import { RoomActivity, type Activity } from '../../rooms/activity.js';

@RoomActivity()
@Injectable()
export class ChatActivity implements Activity {
  readonly key = 'chat';

  label() {
    return ACTIVITY_NAMES.chat;
  }
  view() {
    return {};
  }
}
