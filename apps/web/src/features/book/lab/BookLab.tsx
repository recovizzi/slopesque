// The book lab (`?book-lab`, in `pnpm dev` and the kit build only, left out of the extension like ?draw-lab; F-104…
// F-108): the 3D engine on a demo book (square, portrait, landscape; pages drawn by the engine) or on an exported book,
// every number of its preset tuned live (Tweakpane), the debugging helpers, the replayable scenarios. `?test=1`: the
// engine's test mode (`window.__MPH_TEST__`); `?theme=light|dark`: the page's theme; `?shape=`, `?binding=`
// (`hardcover`, `stapled`, `perfectBound`; `print`, `paper`: stapled) and `?finish=`, `?pages=`, `?bg=`: the book
// shown first. Scripts drive it through `window.bookLab`.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { BookShape, RenderPreset } from '@slopesque/book';
import { BookEngine, DEFAULT_PRESET, type EngineBook } from '@slopesque/book-reader';
import { DEMO_BACKGROUNDS, demoBook } from '@slopesque/book-reader/demo';
import {
  bandsCheck,
  colourFidelity,
  curlEquivalence,
  DEMO_FIXTURES,
  DebugLayer,
  foldCheck,
  endpaperCheck,
  endpaperPose,
  endpaperWitness,
  gutterColumn,
  gutterEquivalence,
  labPasses,
  leavesCheck,
  seenAt,
  type BandsCheck,
  type ColourCheck,
  type CurlCheck,
  type FoldCheck,
  type EndpaperCheck,
  type EndpaperPose,
  type EndpaperSide,
  type GutterCheck,
  type GutterShapeCheck,
  type LabPasses,
  type LeavesCheck,
} from '@slopesque/book-reader/lab';
import { reducedMotion } from '../../../lib/motion';
import { labBinding, samplePages } from './bindings';
import { LabSide, type LabChoice } from './LabSide';
import { mountPane, type PresetPane } from './pane';
import { play, type Scenario } from './scenarios';

export interface BookLab {
  engine(): BookEngine | null;
  /** Shows a demo book (a new engine, its arrival). */
  open(choice: Partial<LabChoice>): void;
  scenario(id: Scenario): Promise<void>;
  /** The lab's debugging helpers on the engine shown. */
  debug(): DebugLayer | null;
  /** The curl's GLSL copy run on the GPU against its TypeScript (spec « Deux copies équivalentes de la courbure »). */
  curlCheck(): CurlCheck | null;
  /** The same for the gutter: a leaf's height across it and a block's top dipping with its page. */
  gutterShapeCheck(): GutterShapeCheck | null;
  /** The colour fidelity on the demo book's chart (its last spread shown). */
  colourCheck(): Promise<ColourCheck | null>;
  /** The leaves measured at this moment (a turning one under the pages, standing over them, the gutter's opening). */
  leavesCheck(): (LeavesCheck & { p: number | null }) | null;
  /** The gutter's pixels against the background's, just after a picture is drawn. */
  gutterCheck(): GutterCheck | null;
  /** A stapled book's fold with its staples and without them, and against its cover (the closed book turned). */
  foldCheck(): FoldCheck | null;
  /** The pages along the binding read with the blocks and without them (a block showing through: a band). */
  bandsCheck(): BandsCheck | null;
  /** An endpaper no sheet rests on, read with what lies over it and alone (null: it is not to be seen lying open). */
  endpaperCheck(side: EndpaperSide): EndpaperCheck | null;
  /** The same endpaper by the book's pose, without drawing: its block or a sheet at rest drawn over it. */
  endpaperPose(side: EndpaperSide): EndpaperPose | null;
  /** The witness of the endpapers' checks on or off: the blocks posed by their old rule, which covered them. */
  endpaperWitness(on: boolean): void;
  /** The textures a position shows (its pages, its endpapers, a hard cover's covers when open). */
  seenAt(position: number): string[];
}

declare global {
  interface Window {
    bookLab?: BookLab;
  }
}

const SHAPES: readonly BookShape[] = ['square', 'portrait', 'landscape'];

function bookOf(c: LabChoice, preset: RenderPreset): EngineBook {
  return demoBook({
    ...DEMO_FIXTURES[c.shape],
    shape: c.shape,
    binding: c.binding,
    pages: c.pages,
    side: c.side,
    preset,
    background: DEMO_BACKGROUNDS[c.background],
    startClosed: true,
  });
}

interface Shown {
  book: EngineBook;
  choice: LabChoice;
  n: number;
}

function Lab({ initial, test }: { initial: LabChoice; test: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const paneBox = useRef<HTMLDivElement>(null);
  const engine = useRef<BookEngine | null>(null);
  const debug = useRef<DebugLayer | null>(null);
  const passes = useRef<LabPasses | null>(null);
  const pane = useRef<PresetPane | null>(null);
  const preset = useRef<RenderPreset>(DEFAULT_PRESET);
  const [shown, setShown] = useState<Shown>(() => ({ book: bookOf(initial, DEFAULT_PRESET), choice: initial, n: 0 }));

  // the quality chosen, read as an engine is built (a choice of it alone sets it in place: `look`)
  const quality = useEffectEvent(() => shown.choice.quality);

  // the engine, a new one for each book shown
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const e = new BookEngine({
      canvas: c,
      book: { ...shown.book, preset: preset.current },
      keys: window,
      test,
      reducedMotion: reducedMotion(),
      ...(quality() && { quality: quality() }),
    });
    engine.current = e;
    debug.current = new DebugLayer(e);
    passes.current = labPasses(e);
    return () => {
      passes.current?.dispose();
      debug.current?.dispose();
      e.dispose();
      engine.current = null;
    };
  }, [shown.book, shown.n, test]);

  // the preset's live settings
  useEffect(() => {
    const box = paneBox.current;
    if (!box) return;
    pane.current = mountPane(box, preset.current, (p, group) => {
      // the soft cover's thickness changes the book's dimensions: built again
      const thicker = p.softCover.thicknessCm !== preset.current.softCover.thicknessCm;
      preset.current = p;
      if (group === 'book' || group === '*' || thicker) setShown(was => ({ ...was, n: was.n + 1 }));
      else engine.current?.setPreset(p);
    });
    return () => pane.current?.dispose();
  }, []);

  const look = (c: Partial<Pick<LabChoice, 'background' | 'quality'>>) => {
    setShown(was => ({ ...was, choice: { ...was.choice, ...c } }));
    if (c.background) engine.current?.setBackground(DEMO_BACKGROUNDS[c.background]);
    if (c.quality) engine.current?.setQuality(c.quality);
  };

  useEffect(() => {
    const open = (choice: Partial<LabChoice>) =>
      setShown(was => {
        const c = { ...was.choice, ...choice };
        c.pages = samplePages(c.binding, c.pages);
        return { book: bookOf(c, preset.current), choice: c, n: was.n + 1 };
      });
    let witness: (() => void) | null = null;
    window.bookLab = {
      engine: () => engine.current,
      open,
      scenario: async id => {
        const e = engine.current;
        if (e) await play(id, e, () => setShown(was => ({ ...was, n: was.n + 1 })));
      },
      debug: () => debug.current,
      curlCheck: () => (engine.current ? curlEquivalence(engine.current.stage.renderer) : null),
      gutterShapeCheck: () => (engine.current ? gutterEquivalence(engine.current.stage.renderer) : null),
      colourCheck: async () => (engine.current ? colourFidelity(engine.current) : null),
      leavesCheck: () => (engine.current ? leavesCheck(engine.current) : null),
      gutterCheck: () => (engine.current ? gutterColumn(engine.current) : null),
      foldCheck: () => (engine.current ? foldCheck(engine.current) : null),
      bandsCheck: () => (engine.current ? bandsCheck(engine.current) : null),
      endpaperCheck: side => (engine.current ? endpaperCheck(engine.current, side) : null),
      endpaperPose: side => (engine.current ? endpaperPose(engine.current, side) : null),
      endpaperWitness: on => {
        witness?.();
        witness = on && engine.current ? endpaperWitness(engine.current) : null;
      },
      seenAt: p => (engine.current ? seenAt(engine.current.dims, p) : []),
    };
    return () => void delete window.bookLab;
  }, []);

  return (
    <main className="book-lab">
      <div className="book-lab-stage">
        <canvas key={shown.n} ref={canvas} className="book-lab-canvas" tabIndex={0} aria-label={shown.book.title} />
      </div>
      <LabSide
        choice={shown.choice}
        shapes={SHAPES}
        engine={() => engine.current}
        debug={() => debug.current}
        passes={() => passes.current}
        pane={() => pane.current}
        onChoice={c => window.bookLab?.open(c)}
        onLook={look}
        onBook={book => setShown(was => ({ book, choice: was.choice, n: was.n + 1 }))}
        onScenario={id => void window.bookLab?.scenario(id)}
      >
        <div ref={paneBox} className="book-lab-pane" />
      </LabSide>
    </main>
  );
}

/** The lab's page (main.tsx mounts it): the theme and the first book from the address. */
export function bookLab(params: URLSearchParams) {
  const theme = params.get('theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
  const shape = SHAPES.find(s => s === params.get('shape')) ?? 'square';
  const bg = params.get('bg');
  const background = bg === 'solid' || bg === 'snow' || bg === 'starry' ? bg : 'starry';
  const binding = labBinding(params.get('binding'), params.get('finish'));
  const pages = samplePages(binding, Math.max(2, Math.min(120, Number(params.get('pages')) || 12)));
  const initial: LabChoice = {
    shape,
    binding,
    pages,
    background,
    side: Number(params.get('side')) || 2048,
  };
  return <Lab initial={initial} test={params.get('test') === '1'} />;
}
