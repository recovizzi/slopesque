// A room starts being played (its first player since the server started): in memory, each activity from the saved
// rules; a round that was running when the server stopped is cancelled, and it is said (in the chat, and in a window
// to whoever comes within 30 min).
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ChatService } from '../../chat/chat.service.js';
import { Activities } from '../activities.service.js';
import type { Activity } from '../activity.js';
import { RoomRegistry } from '../room-registry.js';
import type { RoomRt, RoomSlots } from '../room-rt.js';
import type { Room } from '../room-store.service.js';

@Injectable()
export class RoomLoader {
  /** The rooms being loaded: the players arriving together (all reconnecting after a restart) wait for one load. */
  private readonly loading = new Map<string, Promise<RoomRt>>();

  constructor(
    private readonly rooms: RoomRegistry,
    private readonly activities: Activities,
    private readonly chat: ChatService,
  ) {}

  /** The room being played: the one in memory, or loaded now — once: a second player arriving during the load gets
   *  the same room (two loads made two rooms, each with its own players, timers and notice, the last one replacing
   *  the first in the registry). */
  open(room: Room): Promise<RoomRt> {
    const rt = this.rooms.get(room.id);
    if (rt) return Promise.resolve(rt);
    let loading = this.loading.get(room.id);
    if (!loading) {
      loading = this.load(room)
        .then(loaded => {
          this.rooms.add(loaded);
          return loaded;
        })
        .finally(() => this.loading.delete(room.id));
      this.loading.set(room.id, loading);
    }
    return loading;
  }

  private async load(room: Room): Promise<RoomRt> {
    const rt: RoomRt = { room, seq: 0, members: new Map(), vote: null, notice: null, slots: {} as RoomSlots };
    const activities = this.activities.all();
    for (const a of activities) a.init?.(rt);
    const lost: string[] = [],
      forget: Activity[] = [];
    for (const a of activities) {
      const l = await a.restore?.(rt);
      if (l) {
        lost.push(l);
        forget.push(a);
      }
    }
    for (const a of forget) await a.forget?.(rt);
    // nothing runs any more
    if (Object.keys(rt.room.rules.live ?? {}).length) await this.rooms.saveRules(rt, { live: {} });
    if (lost.length) {
      const what = lost.join(' et '),
        several = lost.length > 1;
      const cancelled = several ? 'ils sont annulés' : 'la partie est annulée';
      const text =
        `Le serveur a redémarré pendant ${what} : ${cancelled}. ` + "Tout reprend à son début ; l'hôte peut relancer.";
      rt.notice = { id: randomUUID(), title: 'Partie perdue', text, at: Date.now() };
      const said = `Le serveur a redémarré : ${what} en cours ${several ? 'sont annulés' : 'est annulé(e)'}.`;
      await this.chat.send(room.id, null, said, null, 'system');
    }
    return rt;
  }
}
