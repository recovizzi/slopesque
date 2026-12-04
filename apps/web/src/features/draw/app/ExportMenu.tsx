// The editor's « envoyer » round, for now (openspec add-draw-app, « Télécharger »; the full export window — the chat,
// the stickers, the emoji, the return path first — is M3): a menu « Télécharger en PNG / en WebP », the work rendered
// by the editor's handle at its own size, the file named after the project.
import { useRef, useState, type RefObject } from 'react';
import { useStore } from '../../../app/store';
import { IconButton, Menu, MenuItem, Popover } from '../../../design';
import type { DrawEditorHandle } from '../editor';
import { fileName } from './model';

export const EXPORT_FAILED = 'Le dessin n’a pas pu être exporté.';
const KINDS = [
  { type: 'image/png', ext: 'png', label: 'Télécharger en PNG' },
  { type: 'image/webp', ext: 'webp', label: 'Télécharger en WebP' },
] as const;

export function ExportMenu({ handle, name }: { handle: RefObject<DrawEditorHandle | null>; name: string }) {
  const [open, setOpen] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  const download = async (k: (typeof KINDS)[number]) => {
    setOpen(false);
    try {
      const h = handle.current;
      if (!h || !link.current) throw new Error('no editor');
      const blob = await h.still({ maxSide: null, type: k.type, quality: 0.92, frame: null });
      const href = URL.createObjectURL(blob);
      link.current.href = href;
      link.current.download = fileName(name, k.ext);
      link.current.click();
      setTimeout(() => URL.revokeObjectURL(href), 30_000);
    } catch {
      useStore.getState().fail(EXPORT_FAILED);
    }
  };
  return (
    <>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        className="dw-export"
        trigger={
          <IconButton
            icon="send"
            label="Exporter"
            shape="round"
            tone="glass"
            size="lg"
            tip
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          />
        }
      >
        <Menu label="Exporter">
          {KINDS.map(k => (
            <MenuItem key={k.ext} icon="download" onClick={() => void download(k)}>
              {k.label}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
      {/* the menu closes as it acts: the link stays */}
      <a ref={link} className="dw-download" hidden aria-hidden="true" tabIndex={-1} />
    </>
  );
}
