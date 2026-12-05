// The drawing lab, in `pnpm dev` and the kit build only (`?draw-lab`, left out of the app's builds like the ?kit
// page): the editor alone on a document a script gives, without a server, an account or a project store — for the
// screenshots of the editor's states and the benchmark of the playback and the exports (tests/e2e/bench/motion.mjs).
// A script opens a document (`window.drawLab.open(json, { glass })`: read and migrated like a stored project) and
// drives the editor as a person would, its handle renders the exports (`handle()`), and `kit()` is the Fabric kit
// the open editor draws with (its renderer, the memory of its compositions' pictures). `?theme=light|dark` sets the
// page's theme, `?urgent` shows a failed save.
import { useEffect, useRef, useState } from 'react';
import { emptyDocument, FULL_PROFILE, parseDocument, type DrawDocument } from '@slopesque/draw';
import { HoverTip, type GlassTone } from '../../../design';
import { createFabric, DrawEditor, type DrawEditorHandle, type FabricKit } from '../editor';

export interface DrawLab {
  /** Opens a document (its JSON); resolves once the editor shows it. */
  open(json: unknown, o?: { glass?: GlassTone }): Promise<void>;
  /** The open editor's handle (null before the first opening). */
  handle(): DrawEditorHandle | null;
  /** The document as the editor has it now. */
  document(): DrawDocument | null;
  /** The kit the open editor draws with (a new one per opening). */
  kit(): FabricKit;
}

declare global {
  interface Window {
    drawLab?: DrawLab;
  }
}

interface Opened {
  doc: DrawDocument;
  glass: GlassTone;
  n: number;
  kit: FabricKit;
}

function Lab({ urgent }: { urgent: boolean }) {
  const [open, setOpen] = useState<Opened>(() => ({
    doc: emptyDocument({ format: 'wide', background: null, animated: false }),
    glass: 'dark',
    n: 0,
    kit: createFabric(),
  }));
  const handle = useRef<DrawEditorHandle>(null);
  const shown = useRef<(() => void) | null>(null);
  const kit = useRef(open.kit);
  useEffect(() => {
    kit.current = open.kit;
  }, [open.kit]);

  useEffect(() => {
    window.drawLab = {
      open: (json, o = {}) =>
        new Promise((resolve, reject) => {
          const r = parseDocument(json);
          if (!r.ok) return reject(new Error(r.issues.join('; ')));
          shown.current = resolve;
          setOpen(was => ({ doc: r.doc, glass: o.glass ?? 'dark', n: was.n + 1, kit: createFabric() }));
        }),
      handle: () => handle.current,
      document: () => handle.current?.document() ?? null,
      kit: () => kit.current,
    };
    return () => void delete window.drawLab;
  }, []);

  useEffect(() => {
    const done = shown.current;
    shown.current = null;
    if (done) requestAnimationFrame(() => done());
  }, [open]);

  return (
    <main className="draw-lab">
      <DrawEditor
        key={open.n}
        kit={open.kit}
        profile={FULL_PROFILE}
        document={open.doc}
        blobs={new Map()}
        handle={handle}
        onChange={() => {}}
        onClose={() => {}}
        title={
          <span className="dw-title" data-urgent={urgent ? '' : undefined}>
            <span className="dw-title-name">Ciel étoilé</span>
            <span className="dw-title-state">{urgent ? 'Enregistrement impossible' : 'Enregistré'}</span>
          </span>
        }
        glass={open.glass}
        onGlassChange={glass => setOpen(was => ({ ...was, glass }))}
      />
      <HoverTip />
    </main>
  );
}

/** The lab's page (main.tsx mounts it): the theme from the address, `urgent` a title saying a save failed. */
export function drawLab(params: URLSearchParams) {
  const theme = params.get('theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
  return <Lab urgent={params.has('urgent')} />;
}
