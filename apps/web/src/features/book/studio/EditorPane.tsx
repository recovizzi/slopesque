// The page open in the studio (openspec add-book-app, book-app « L'éditeur de page est le Dessin au profil livre »,
// « Gros livres »; spec F-050, F-046): the page's editor (page/PageHost), one at a time — mounted again for another
// page, or when the page changed outside it —; while the page is read, its thumbnail and a discreet sign, never a
// gesture blocked; a book open elsewhere, its pages shown without an editor. The editor's title is the page's name
// with its menu (« ▾ »); its round button bottom right, « Voir le livre ».
import { PAGE_SIDE, TEXT_SWATCHES } from '@slopesque/book';
import type { Id } from '@slopesque/draw';
import { useEffect, useMemo } from 'react';
import { Button, IconButton, LoadingState, MenuButton, cssVars } from '../../../design';
import { compressPicture, keptSide } from '../../../lib/keep-picture';
import { PageHost } from '../page/PageHost';
import { setImportant } from './actions';
import { useAssetsVersion, type BookAssets } from './assets';
import { PageMenuItems } from './pages/PageMenu';
import type { Live } from './session/live';
import { pageEdited } from './session/saver';
import { indexOf, useStudio } from './session/state';
import { promote } from './session/structure';

export const PREVIEW_SOON = 'Arrive avec l’aperçu.';

export interface EditorPaneProps {
  live: Live;
  assets: BookAssets;
  /** « Voir le livre » on this page (absent: not yet there). */
  onPreview?: (pageId: string) => void;
  say(message: string): void;
}

function PageTitle({ live, id, name, say }: { live: Live; id: string; name: string; say(m: string): void }) {
  return (
    <MenuButton
      label={`Menu de ${name}`}
      tone="glass"
      className="mph-page-title"
      trigger={(open, toggle) => (
        <Button
          size="xs"
          variant="ghost"
          tone="glass"
          icon="chevronDown"
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={toggle}
        >
          {name}
        </Button>
      )}
    >
      {close => (
        <PageMenuItems
          live={live}
          id={id}
          close={close}
          say={say}
          onRename={() => live.s.getState().set({ propsOpen: true, propsTab: 'page', naming: true })}
        />
      )}
    </MenuButton>
  );
}

function Editing({ live, assets, onPreview, say, id }: EditorPaneProps & { id: string }) {
  const book = useStudio(s => s.book);
  const slot = useStudio(s => s.slots.get(id));
  const marksShown = useStudio(s => s.marksShown);
  const writeOnOpen = useStudio(s => s.writeOnOpen === id);
  const version = useAssetsVersion(assets);
  useEffect(() => {
    live.attach(id);
    return () => live.detach(id);
  }, [live, id]);
  const fonts = book.customFonts;
  const faces = useMemo(
    () =>
      fonts.flatMap(f => {
        const url = version >= 0 ? assets.url(f.assetId) : null;
        return url ? [{ family: f.family, weight: f.weight, style: f.style, url }] : [];
      }),
    [fonts, assets, version],
  );
  const palette = useMemo(() => [book.defaults.textColor, ...TEXT_SWATCHES], [book.defaults.textColor]);
  const side = slot ? keptSide(slot.page.draw.canvas, PAGE_SIDE) : PAGE_SIDE;
  const keep = useMemo(
    () => async (file: Blob) => {
      const k = await compressPicture(file, side);
      return { ...k, url: assets.hold(k.blob) };
    },
    [assets, side],
  );
  if (!slot) return null;
  const index = indexOf(book, id);
  const ref = book.pages[index];
  return (
    <PageHost
      book={book}
      index={index}
      page={slot.page}
      blobs={slot.blobs}
      past={slot.past}
      kit={live.kit}
      handle={live.editor}
      marksShown={marksShown}
      faces={faces}
      palette={palette}
      title={<PageTitle live={live} id={id} name={ref?.name ?? slot.page.name} say={say} />}
      send={
        <IconButton
          icon="bookOpen"
          label="Voir le livre"
          tone="glass"
          tip
          blocked={onPreview ? null : PREVIEW_SOON}
          onClick={() => onPreview?.(id)}
        />
      }
      writeOnOpen={writeOnOpen}
      onWriting={() => live.s.getState().set({ writeOnOpen: null })}
      onChange={(doc, blobs, past) => {
        if (ref?.role === 'filler') promote(live, id);
        pageEdited(live.s, id, doc, blobs, past);
        live.saver.touch();
      }}
      onSelection={(ids: readonly Id[]) => live.s.getState().set({ selection: ids })}
      onImportant={(ids, on) => setImportant(live, id, ids, on)}
      onSaveShortcut={() => live.s.getState().set({ versions: 'save' })}
      keep={keep}
      say={say}
    />
  );
}

export function EditorPane(p: EditorPaneProps) {
  const id = useStudio(s => s.current);
  const generation = useStudio(s => s.generation);
  const loaded = useStudio(s => s.slots.has(s.current));
  const broken = useStudio(s => s.broken.get(s.current));
  const writable = useStudio(s => s.writable);
  const thumb = useStudio(s => s.thumbs.get(s.current));
  const trim = useStudio(s => s.book.format.trimMm);
  if (writable && loaded) return <Editing key={`${id}:${generation}`} {...p} id={id} />;
  return (
    <div className="mph-page-still" style={cssVars({ 'mph-page-ratio': `${trim.w} / ${trim.h}` })}>
      {thumb ? <img src={thumb} alt="" className="mph-page-still-img" /> : <span className="mph-page-still-blank" />}
      {broken ? (
        <p className="mph-page-broken" role="alert">
          Cette page ne se lit pas : {broken}
        </p>
      ) : (
        !loaded && <LoadingState className="mph-page-loading">Lecture de la page…</LoadingState>
      )}
    </div>
  );
}
