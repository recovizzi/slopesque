// The versions' API over the studio's store (api.ts): what waits written first before a version is kept or one is
// restored; « Ouvrir en lecture » closes the versions' window and shows the version.
import { useMemo } from 'react';
import type { BookStore } from '../../storage';
import type { Live } from '../../session/live';
import type { VersionsApi } from './api';

export function useVersionsApi(live: Live, store: BookStore, bookId: string, onRead: (v: string) => void): VersionsApi {
  return useMemo<VersionsApi>(
    () => ({
      list: () => store.versions(bookId),
      cover: v => store.versionCover(bookId, v),
      save: async name => {
        await live.saver.flush();
        return store.saveVersion(bookId, { name, origin: 'manual' });
      },
      restore: async v => {
        await live.saver.flush();
        await store.restore(bookId, v);
      },
      remove: v => store.removeVersion(bookId, v),
      read: v => {
        live.s.getState().set({ versions: null });
        onRead(v);
      },
    }),
    [store, bookId, live, onRead],
  );
}
