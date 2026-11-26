import { Module } from '@nestjs/common';
import { ChatActivity } from './chat.activity.js';

@Module({ providers: [ChatActivity] })
export class ChatActivityModule {}
