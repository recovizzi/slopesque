// The GIF window, next to the button that opened it (the chat's « + », a poll's choice): a search field (sent
// SEARCH_DELAY after the last key), the tabs Tendances / Résultats, Récents (this device) and Favoris (my account), a
// grid in two columns loaded by pages while scrolling. Opens on Récents when there are some, else on Tendances. A
// click sends the GIF (`onPick`, then closed); the star keeps it in Favoris. Without a key, a refused key or no
// answer, it says which. Rendered only while open (its owner stops rendering it on `onClose`).
import { useEffect, useRef, useState } from 'react';
import { ServerGifs, toggleGifFavorite } from './server-gifs';
import { useStore } from '../../../app/store';
import { Floating, Pressable, ScrollArea, Tabs, TextInput } from '../../../design';
import {
  gifColumns,
  gifCredit,
  gifStatus,
  pushRecentGif,
  SEARCH_DELAY,
  type Gif,
  type GifSource,
  type GifTab,
} from './model';
import { GifStar } from './GifStar';
import { useGifFeed } from './useGifFeed';

interface GifPickerProps {
  anchor: Element;
  onPick: (g: Gif) => void;
  onClose: () => void;
  source?: GifSource;
}
const NONE: Gif[] = [];

export function GifPicker({ anchor, onPick, onClose, source: given }: GifPickerProps) {
  const input = useRef<HTMLInputElement>(null),
    grid = useRef<HTMLDivElement>(null),
    timer = useRef(0);
  const recent = useStore(s => s.device.gifRecent),
    favorites = useStore(s => s.account?.gifFavorites) ?? NONE;
  const [source] = useState(() => given ?? new ServerGifs());
  const feed = useGifFeed(source, recent.length ? 'recent' : 'trending', grid);
  useEffect(() => {
    requestAnimationFrame(() => input.current?.focus());
    return () => clearTimeout(timer.current);
  }, []);

  const items = feed.tab === 'trending' ? feed.items : feed.tab === 'recent' ? recent : favorites;
  const status = gifStatus({ ...feed, count: items.length });
  const stars = new Set(favorites.map(g => g.id));
  const tab = (id: GifTab, label: string, n?: number) => ({
    id,
    label: n ? (
      <>
        {label} <small>{n}</small>
      </>
    ) : (
      label
    ),
  });
  const search = (v: string, now = false) => {
    clearTimeout(timer.current);
    if (now) feed.search(v);
    else timer.current = window.setTimeout(() => feed.search(v), SEARCH_DELAY); // no request per key
  };

  return (
    <Floating
      anchor={anchor}
      onClose={onClose}
      maxW={380}
      maxH={460}
      surface
      className="gif-pop"
      role="dialog"
      aria-label="GIF"
    >
      <div className="gif-head">
        <TextInput
          ref={input}
          type="search"
          className="gif-search"
          placeholder="Rechercher un GIF"
          aria-label="Rechercher un GIF"
          autoComplete="off"
          spellCheck={false}
          onChange={e => search(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && search(e.currentTarget.value, true)}
        />
      </div>
      <Tabs
        variant="pills"
        className="gif-tabs"
        value={feed.tab}
        onChange={feed.show}
        tabs={[
          tab('trending', feed.query ? 'Résultats' : 'Tendances'),
          tab('recent', 'Récents', recent.length),
          tab('favorites', 'Favoris', favorites.length),
        ]}
      />
      <ScrollArea
        className="gif-scroll"
        viewClassName="gif-grid"
        tabIndex={-1}
        ref={grid}
        onScroll={() => void feed.more()}
      >
        <div className="gif-cols">
          {gifColumns(items).map((col, i) => (
            <div key={i} className="gif-col">
              {col.map((g, j) => (
                <GifItem
                  key={`${j}:${g.id}`}
                  g={g}
                  favorite={stars.has(g.id)}
                  onSend={() => {
                    // kept in « Récents » here, whichever host takes it (the chat, a poll, a document)
                    const st = useStore.getState();
                    st.setDevice({ gifRecent: pushRecentGif(st.device.gifRecent, g) });
                    onPick(g);
                    onClose();
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        <p className="gif-status" hidden={!status}>
          {status}
        </p>
      </ScrollArea>
      <p className="gif-credit">{gifCredit(feed.provider)}</p>
    </Floating>
  );
}

function GifItem({ g, favorite, onSend }: { g: Gif; favorite: boolean; onSend: () => void }) {
  return (
    <div className="gif-item" data-gif={g.id}>
      <Pressable className="gif-send" title={`Envoyer ${g.title}`} onClick={onSend}>
        <img src={g.url} width={g.w} height={g.h} alt={`GIF ${g.title}`} loading="lazy" draggable={false} />
      </Pressable>
      <GifStar
        favorite={favorite}
        title={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        onClick={() => toggleGifFavorite(g)}
      />
    </div>
  );
}
