// GIFs (openspec: chat-activity, Fournisseurs de GIF; external-services): KLIPY, then GIPHY, then KLIPY with ads as a
// fallback chain (design.md decision 19), the
// keys on the server only; a search and its next pages stay with one provider; results kept in Redis (search 1 h,
// trending 15 min) for every player; a failing provider is skipped 5 min. Without any key the window says so.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { gifRefOf, isGifUrl, RETENTION, type GifPage, type GifRef } from '@slopesque/shared';
import { ENV, type Env } from '../config/config.module.js';
import { CacheService } from '../cache/cache.service.js';

const PER_PAGE = 24,
  TIMEOUT = 5000;
type Failure = 'refused' | 'down';
/** A page of a provider; `page` is its cursor (the next one in `next`, null at the end). */
interface Provider {
  name: string;
  fetch(q: string | null, page: number): Promise<{ items: GifRef[]; next: number | null }>;
}

class ProviderError extends Error {
  constructor(
    readonly kind: Failure,
    msg: string,
  ) {
    super(msg);
  }
}

// The providers' raw answers: every field optional and every extra field kept, a field of the wrong type is read as
// missing (the mapping below already drops what lacks a url).
const maybe = z.unknown().optional();
const loose = <T extends z.ZodType>(t: T) => t.optional().catch(undefined);
const Rendition = z.looseObject({ url: loose(z.string()), width: maybe, height: maybe });
const KlipyFile = z.looseObject({ webp: loose(Rendition.nullable()), gif: loose(Rendition.nullable()) });
const KlipyItem = z
  .looseObject({
    id: maybe,
    slug: maybe,
    title: maybe,
    type: maybe,
    file: z
      .looseObject({
        sm: loose(KlipyFile.nullable()),
        md: loose(KlipyFile.nullable()),
        hd: loose(KlipyFile.nullable()),
      })
      .nullish()
      .catch(undefined),
  })
  .nullable();
export type KlipyItem = z.infer<typeof KlipyItem>;
const KlipyAnswer = z.looseObject({
  data: z.looseObject({ data: z.array(KlipyItem).nullish(), has_next: maybe }).nullish(),
});
const GiphyItem = z
  .looseObject({
    id: maybe,
    title: maybe,
    images: z
      .looseObject({
        fixed_width: z
          .looseObject({ url: loose(z.string()), webp: loose(z.string()), width: maybe, height: maybe })
          .nullish()
          .catch(undefined),
        original: z
          .looseObject({ url: loose(z.string()) })
          .nullish()
          .catch(undefined),
      })
      .nullish()
      .catch(undefined),
  })
  .nullable();
const GiphyAnswer = z.looseObject({
  data: z.array(GiphyItem).nullish(),
  pagination: z
    .looseObject({ offset: z.number(), count: z.number(), total_count: z.number().nullish() })
    .nullish()
    .catch(undefined),
});

async function getJson<S extends z.ZodType>(url: string, schema: S): Promise<z.infer<S>> {
  let r: Response;
  try {
    r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), headers: { accept: 'application/json' } });
  } catch (e) {
    throw new ProviderError('down', (e as Error).message);
  }
  if (r.status === 401 || r.status === 403) throw new ProviderError('refused', `HTTP ${r.status}`);
  if (!r.ok) throw new ProviderError('down', `HTTP ${r.status}`);
  let body: unknown;
  try {
    body = await r.json();
  } catch {
    throw new ProviderError('down', 'réponse invalide');
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ProviderError('down', 'réponse invalide');
  return parsed.data;
}

// ads: asked only with the key « avec pub », the last of the chain. Those flagged (type « ad ») are hidden and the page
// is filled from the next results (more requests if needed, the cursor = KLIPY page × 1000 + its items already used);
// a result not flagged can't be told apart: it is shown. (2026-11-19: no ad sent yet, the same results with both keys.)
const AD = {
  'ad-min-width': '50',
  'ad-max-width': '380',
  'ad-min-height': '50',
  'ad-max-height': '250',
  'ad-language': 'fr',
};
const klipyItem = (x: KlipyItem): GifRef | null => {
  const f = x?.file?.sm ?? x?.file?.md ?? x?.file?.hd; // sm: ~200 px wide, the weight of a chat GIF
  const pick = f?.webp ?? f?.gif;
  return pick?.url
    ? {
        id: String(x?.id ?? x?.slug),
        provider: 'KLIPY',
        url: pick.url,
        w: Number(pick.width) || 240,
        h: Number(pick.height) || 180,
        title: String(x?.title ?? 'GIF'),
        original: gifOriginal(x?.file?.hd?.gif?.url ?? x?.file?.md?.gif?.url ?? x?.file?.sm?.gif?.url),
      }
    : null;
};
/** A provider's standard GIF, at its best size (the viewer's download, openspec update-image-formats): null when it
 *  gives none, or a link we would not take back in an intent. */
const gifOriginal = (u: string | undefined) => (u && isGifUrl(u) ? u : null);
type RawPage = (q: string | null, page: number) => Promise<{ list: KlipyItem[]; hasNext: boolean }>;

/** KLIPY with ads: PER_PAGE results without the flagged ads, from as many KLIPY pages as needed. */
export async function fillWithoutAds(raw: RawPage, q: string | null, cursor: number) {
  let page = Math.floor(cursor / 1000) + 1,
    skip = cursor % 1000;
  const items: GifRef[] = [];
  for (let calls = 0; calls < 4; calls++) {
    const { list, hasNext } = await raw(q, page);
    for (let i = skip; i < list.length; i++) {
      if (items.length === PER_PAGE) return { items, next: (page - 1) * 1000 + i };
      const x = list[i] ?? null;
      if (x?.type === 'ad') continue;
      const g = klipyItem(x);
      if (g) items.push(g);
    }
    if (!hasNext) return { items, next: null };
    if (items.length === PER_PAGE) return { items, next: page * 1000 };
    page++;
    skip = 0;
  }
  return { items, next: (page - 1) * 1000 };
}

const klipy = (key: string, ads: boolean, onAd: (ad: object) => void): Provider => {
  const raw: RawPage = async (q, page) => {
    const base = `https://api.klipy.com/api/v1/${encodeURIComponent(key)}/gifs/${q ? 'search' : 'trending'}`;
    const params = new URLSearchParams({
      ...(q ? { q } : {}),
      page: String(page),
      per_page: String(PER_PAGE),
      locale: 'fr_FR',
      customer_id: 'slopesque',
      ...(ads ? AD : {}),
    });
    const j = await getJson(`${base}?${params}`, KlipyAnswer);
    const list = j.data?.data ?? [];
    const ad = list.find(x => x?.type === 'ad');
    if (ad) onAd(ad);
    return { list, hasNext: !!j.data?.has_next };
  };
  return {
    name: ads ? 'KLIPY-PUB' : 'KLIPY',
    async fetch(q, page) {
      if (ads) return fillWithoutAds(raw, q, page);
      const { list, hasNext } = await raw(q, page + 1);
      const items = list
        .filter(x => x?.type !== 'ad')
        .map(klipyItem)
        .filter((x): x is GifRef => !!x);
      return { items, next: hasNext ? page + 1 : null };
    },
  };
};

const giphy = (key: string): Provider => ({
  name: 'GIPHY',
  async fetch(q, page) {
    const params = new URLSearchParams({
      api_key: key,
      limit: String(PER_PAGE),
      offset: String(page * PER_PAGE),
      rating: 'r',
      ...(q ? { q, lang: 'fr' } : {}),
    });
    const j = await getJson(`https://api.giphy.com/v1/gifs/${q ? 'search' : 'trending'}?${params}`, GiphyAnswer);
    const items = (j.data ?? [])
      .map((x): GifRef | null => {
        const f = x?.images?.fixed_width;
        return f?.url
          ? {
              id: String(x?.id),
              provider: 'GIPHY',
              url: f.webp || f.url,
              w: Number(f.width) || 200,
              h: Number(f.height) || 150,
              title: String(x?.title || 'GIF'),
              original: gifOriginal(x?.images?.original?.url),
            }
          : null;
      })
      .filter((x): x is GifRef => !!x);
    const p = j.pagination;
    const more = p ? p.offset + p.count < Math.min(p.total_count ?? 0, 4999) : items.length === PER_PAGE;
    return { items, next: more ? page + 1 : null };
  },
});

@Injectable()
export class GifService {
  private readonly log = new Logger('GIF');
  private readonly providers: Provider[];
  private adSeen = false; // the fields of the first ad are logged once per process

  constructor(
    @Inject(ENV) env: Env,
    private readonly cache: CacheService,
  ) {
    const onAd = (ad: object) => {
      if (this.adSeen) return;
      this.adSeen = true;
      this.log.log(`KLIPY : pubs reçues et cachées (champs : ${Object.keys(ad).join(', ')})`);
    };
    this.providers = [
      env.KLIPY_API_KEY && klipy(env.KLIPY_API_KEY, false, onAd),
      env.GIPHY_API_KEY && giphy(env.GIPHY_API_KEY),
      env.KLIPY_API_KEY_WITH_AD && klipy(env.KLIPY_API_KEY_WITH_AD, true, onAd),
    ].filter((p): p is Provider => !!p);
    if (!this.providers.length) {
      this.log.warn('aucune clé (KLIPY_API_KEY, GIPHY_API_KEY, KLIPY_API_KEY_WITH_AD) : la fenêtre GIF le dira');
    }
  }

  get configured() {
    return this.providers.map(p => p.name);
  }

  /** A page of results; `stick`: the provider of the first page (a grid never mixes providers). */
  async page(q: string | null, page: number, stick?: string | null): Promise<GifPage> {
    if (!this.providers.length) return { items: [], next: null, provider: null, error: 'no-key' };
    const norm = q?.trim().toLowerCase().replace(/\s+/g, ' ') ?? null;
    const chain = stick ? this.providers.filter(p => p.name === stick) : this.providers;
    let failure: Failure = 'down';
    for (const p of chain) {
      if (await this.cache.get(`gif:down:${p.name}`)) continue;
      const key = `gif:${p.name}:${norm ?? '#trending'}:${page}`;
      const hit = await this.cache.get<GifPage>(key);
      if (hit) return { ...hit, items: hit.items.map(gifRefOf) }; // a page cached before `original` existed
      try {
        const r = await p.fetch(norm, page);
        const out: GifPage = { items: r.items, next: r.next, provider: p.name, error: null };
        await this.cache.set(key, out, norm ? RETENTION.gifSearch : RETENTION.gifTrending);
        return out;
      } catch (e) {
        const err = e as ProviderError;
        failure = err.kind === 'refused' && failure !== 'down' ? 'refused' : (err.kind ?? 'down');
        const what = err.kind === 'refused' ? 'clé refusée' : 'pas de réponse';
        this.log.warn(`${p.name} : ${what} (${err.message}) ; essai du suivant`);
        await this.cache.set(`gif:down:${p.name}`, true, RETENTION.failedLookup);
      }
    }
    return { items: [], next: null, provider: null, error: failure };
  }
}
