// The GIF window's source (our server) and my favourite GIFs, kept with my account.
import { GIF_FAVORITES_MAX, type GifRef } from '@slopesque/shared';
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';

/** The GIF window's source: our server; a search's next pages stay with the provider of its first page. */
export class ServerGifs {
  requests = 0;
  private provider: string | null = null;
  private cursor = 0; // the server's cursor of the next page (a provider's page, or more: KLIPY with ads fills its pages)
  async trending(page: number) {
    return this.get('gif:list-trending', { page });
  }
  async search(q: string, page: number) {
    return this.get('gif:search', { query: q, page });
  }
  private async get(name: 'gif:search' | 'gif:list-trending', body: { page: number; query?: string }) {
    if (body.page === 0) {
      this.provider = null;
      this.cursor = 0;
    }
    this.requests++;
    const r = await request(name, { ...body, page: this.cursor, provider: this.provider });
    if (!r.ok) return { items: [], hasNext: false, provider: null, error: 'down' as const };
    this.provider = r.value.provider;
    this.cursor = r.value.next ?? this.cursor;
    return { items: r.value.items, hasNext: r.value.next !== null, provider: r.value.provider, error: r.value.error };
  }
}

/** A GIF into my favourites, or out (kept with my account, 200 at most). */
export function toggleGifFavorite(g: GifRef) {
  const st = useStore.getState(),
    acc = st.account;
  if (!acc) return;
  const list = acc.gifFavorites,
    on = list.some(x => x.id === g.id);
  const next = on ? list.filter(x => x.id !== g.id) : [g, ...list].slice(0, GIF_FAVORITES_MAX);
  st.setAccount({ ...acc, gifFavorites: next });
  void request('gif:set-favorites', { favorites: next });
}
