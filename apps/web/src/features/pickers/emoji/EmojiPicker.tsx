// The emoji window (`.emoji-pop`, in <body>), next to `anchor`, holding the panel's picker (picker.ts: one element,
// kept between two openings, taken in once loaded; the window stays hidden until then). `onClose` when it closes by
// itself (a pick unless `keepOpen`, a click outside, Escape, a resize, another emoji window opened): the owner stops
// rendering it. Under the picker, the room's emoji count and « Gérer »: the Stickers et emoji app on its Emoji tab
// (openspec: add-stickers-app).
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useStore } from '../../../app/store';
import { Button, Floating, Note } from '../../../design';
import { openLibrary } from '../../stickers/open';
import { claimPicker, loadPicker, releasePicker, type PickerOpening } from './picker';

interface EmojiPickerProps {
  anchor: Element;
  onPick: (emoji: string) => void;
  onClose: () => void;
  keepOpen?: boolean;
}

/** As many columns of emoji as the window's width holds. */
const columns = (width: number) => String(Math.max(6, Math.floor((width - 16) / 40)));

export function EmojiPicker({ anchor, onPick, onClose, keepOpen = false }: EmojiPickerProps) {
  const box = useRef<HTMLDivElement>(null),
    width = useRef(0);
  const [ready, setReady] = useState(false);
  const count = useStore(s => s.room?.emoji.length ?? null);
  const pick = useEffectEvent(onPick),
    close = useEffectEvent(onClose);
  useEffect(() => {
    let live = true;
    const o: PickerOpening = { keepOpen, onPick: e => pick(e), onClose: () => close() };
    claimPicker(o);
    loadPicker().then(
      p => {
        if (!live || !box.current) return;
        p.style.setProperty('--num-columns', columns(width.current));
        box.current.prepend(p); // taken out of the window it was in before, if any; its line under it
        setReady(true);
        requestAnimationFrame(() => p.shadowRoot?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()); // type to search
      },
      () => {
        if (live) close();
      },
    );
    return () => {
      live = false;
      releasePicker(o);
    };
  }, [keepOpen]);
  return (
    <Floating
      ref={box}
      portal
      anchor={anchor}
      onClose={onClose}
      onPlace={s => {
        width.current = s.width;
      }}
      className="emoji-pop"
      hidden={!ready}
    >
      {count !== null && (
        <div className="emoji-manage">
          <Note as="span">
            {count ? `${count} emoji du salon (Personnalisé)` : 'Aucun emoji du salon pour l’instant'}
          </Note>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onClose();
              openLibrary('emoji');
            }}
          >
            Gérer
          </Button>
        </div>
      )}
    </Floating>
  );
}
