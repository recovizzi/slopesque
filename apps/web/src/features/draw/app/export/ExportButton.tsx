// The editor's round « envoyer » (openspec add-draw-app, « Exporter et envoyer »): it opens the export window, which
// reads what the work is made of at that moment (the handle's info and document) and keeps it while it is open.
import { useState, type RefObject } from 'react';
import type { FormatKey } from '@slopesque/draw';
import { IconButton } from '../../../../design';
import type { ReturnPath } from '../../../apps/open';
import type { DrawEditorHandle, DrawInfo } from '../../editor';
import { ExportWindow } from './ExportWindow';

export function ExportButton({
  handle,
  name,
  back,
}: {
  handle: RefObject<DrawEditorHandle | null>;
  name: string;
  back: ReturnPath | null;
}) {
  const [open, setOpen] = useState<{ info: DrawInfo; format: FormatKey } | null>(null);
  return (
    <>
      <IconButton
        icon="send"
        label="Exporter"
        shape="round"
        tone="glass"
        size="lg"
        tip
        aria-haspopup="dialog"
        aria-expanded={open !== null}
        onClick={() => {
          const h = handle.current;
          if (h) setOpen({ info: h.info(), format: h.document().canvas.format });
        }}
      />
      {open && <ExportWindow handle={handle} name={name} back={back} {...open} onClose={() => setOpen(null)} />}
    </>
  );
}
