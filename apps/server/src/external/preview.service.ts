// Link previews (openspec: chat-activity, Aperçu des liens): the first link of a message, read once by the server
// (Open Graph, a YouTube video through oEmbed), kept 7 days in Redis, its image stored as a « preview » picture (7 days):
// no player contacts the site before clicking. One reading at a time per link; a site without preview: nothing.
import { Injectable, Logger } from '@nestjs/common';
import { findLinks, youtubeId } from '@slopesque/engines';
import { RETENTION, YOUTUBE_ID, type LinkPreview } from '@slopesque/shared';
import { CacheService } from '../cache/cache.service.js';
import { MediaService } from '../media/media.service.js';
import { cardFields, pageMeta } from './page-meta.js';
import { safeFetch } from './safe-fetch.js';

/** Where a link's preview is kept in Redis, before its address (BookPreviews forgets a book's). */
export const LINK_PREVIEW_KEY = 'link-preview:';

@Injectable()
export class PreviewService {
  private readonly log = new Logger('Aperçus');
  private readonly reading = new Map<string, Promise<LinkPreview | null>>();

  constructor(
    private readonly cache: CacheService,
    private readonly media: MediaService,
  ) {}

  /** The preview of a message's first link, or null. */
  async forText(text: string): Promise<LinkPreview | null> {
    const first = findLinks(text)[0];
    if (!first) return null;
    const key = `${LINK_PREVIEW_KEY}${first.href}`;
    const hit = await this.cache.get<{ p: LinkPreview | null }>(key);
    if (hit) return hit.p;
    let p = this.reading.get(first.href);
    if (!p) {
      p = this.read(first.href).catch(e => {
        this.log.warn(`${first.href} : ${(e as Error).message}`);
        return null;
      });
      this.reading.set(first.href, p);
      void p.finally(() => this.reading.delete(first.href));
    }
    const result = await p;
    await this.cache.set(key, { p: result }, result ? RETENTION.linkPreviews : RETENTION.failedLookup);
    return result;
  }

  private async read(href: string): Promise<LinkPreview | null> {
    const yt = youtubeId(href);
    if (yt && YOUTUBE_ID.test(yt)) {
      const o = await safeFetch(
        `https://www.youtube.com/oembed?${new URLSearchParams({ url: `https://www.youtube.com/watch?v=${yt}`, format: 'json' })}`,
        { maxBytes: 64_000, accept: 'application/json' },
      );
      let title = 'Vidéo YouTube';
      try {
        if (o) title = JSON.parse(o.body.toString('utf8')).title || title;
      } catch {
        /* keep the default */
      }
      return {
        kind: 'video',
        url: href,
        site: 'YouTube',
        title,
        text: null,
        image: await this.image(`https://i.ytimg.com/vi/${encodeURIComponent(yt)}/hqdefault.jpg`),
        videoId: yt, // played by the server's own page (youtube-page.ts): an extension's page sends no Referer
      };
    }
    const page = await safeFetch(href, { maxBytes: 1_000_000, accept: 'text/html,application/xhtml+xml' });
    if (!page || !/html/i.test(page.type)) return null;
    const card = cardFields(pageMeta(page.body.toString('utf8')), page.url);
    if (!card) return null;
    return {
      kind: 'card',
      url: href,
      site: card.site,
      title: card.title,
      text: card.text,
      image: card.image ? await this.image(card.image) : null,
      videoId: null,
    };
  }

  /** A preview's image, stored by us (no player loads it from the site). */
  private async image(url: string) {
    const r = await safeFetch(url, { maxBytes: 5_000_000, accept: 'image/*', timeoutMs: 4000 });
    if (!r || !/^image\//i.test(r.type)) return null;
    try {
      return this.media.url((await this.media.store('preview', r.body)).id);
    } catch {
      return null;
    }
  }
}
