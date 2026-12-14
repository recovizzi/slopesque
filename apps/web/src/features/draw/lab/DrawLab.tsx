// The drawing lab, in `pnpm dev` and the kit build only (`?draw-lab`, left out of the app's builds like the ?kit
// page): the editor alone on a document a script gives, without a server, an account or a project store — for the
// screenshots of the editor's states and the benchmark of the playback and the exports (tests/e2e/bench/motion.mjs).
// A script opens a document (`window.drawLab.open(json)`: read and migrated like a stored project) and
// drives the editor as a person would, its handle renders the exports (`handle()`), and `kit()` is the Fabric kit
// the open editor draws with (its renderer, the memory of its compositions' pictures). `?theme=light|dark` sets the
// page's theme; `&host`, the editor mounted as a host would mount it, on a page (host-lab.tsx).
import { useEffect, useRef, useState } from 'react';
import { emptyDocument, FULL_PROFILE, parseDocument, type DrawDocument } from '@slopesque/draw';
import { HoverTip, type GlassTone } from '../../../design';
import { createFabric, DrawEditor, type DrawEditorHandle, type DrawEditorProps, type EngineKit } from '../editor';
import { HOST_PROFILE, hostPage, hostProps } from './host-lab';

export interface DrawLab {
  /** Opens a document (its JSON); resolves once the editor shows it. */
  open(json: unknown): Promise<void>;
  /** The open editor's handle (null before the first opening). */
  handle(): DrawEditorHandle | null;
  /** The kit the open editor draws with (a new one per opening). */
  kit(): EngineKit;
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
  kit: EngineKit;
}

function Lab({ host }: { host: Partial<DrawEditorProps> | null }) {
  const [open, setOpen] = useState<Opened>(() => ({
    doc: host ? hostPage() : emptyDocument({ format: 'wide', background: null, animated: false }, FULL_PROFILE),
    glass: 'dark',
    n: 0,
    kit: createFabric(),
  }));
  const kit = useRef(open.kit);
  const handle = useRef<DrawEditorHandle>(null);
  const shown = useRef<(() => void) | null>(null);

  useEffect(() => {
    window.drawLab = {
      open: json =>
        new Promise((resolve, reject) => {
          const r = parseDocument(json);
          if (!r.ok) return reject(new Error(r.issues.join('; ')));
          shown.current = resolve;
          // the kit is made here, not in the updater (an updater is pure: StrictMode calls it twice)
          const next = createFabric();
          kit.current = next;
          setOpen(was => ({ ...was, doc: r.doc, n: was.n + 1, kit: next }));
        }),
      handle: () => handle.current,
      kit: () => kit.current,
    };
    return () => void delete window.drawLab;
  }, []);

  // a kit given to the editor is its host's: the lab closes each one when the next opens, and its last at the end
  useEffect(() => () => void open.kit.renderer.dispose(), [open.kit]);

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
        profile={host ? HOST_PROFILE : FULL_PROFILE}
        document={open.doc}
        blobs={new Map()}
        handle={handle}
        onChange={() => {}}
        onClose={() => {}}
        glass={open.glass}
        onGlassChange={glass => setOpen(was => ({ ...was, glass }))}
        {...host}
      />
      <HoverTip />
    </main>
  );
}

/** The lab's page (main.tsx mounts it): the theme from the address. */
export function drawLab(params: URLSearchParams) {
  const theme = params.get('theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
  return <Lab host={params.has('host') ? hostProps() : null} />;
}
