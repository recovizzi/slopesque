// The home's welcome animation (spec F-001 to F-004): over the home, already mounted underneath, the engine's own book
// « Ma Petite Histoire » arrives, opens and turns a page, then fades into the home — 2.5 s from the engine's start, the
// engine waited for 2 s at most. Once in the panel's life (this module's), never when « Animation d'accueil » is off
// (its host asks `welcomeDue`). A click, Escape or Enter ends it at once. The engine later than that (its import,
// slow): the home without it. « Reduce motion » (lib/motion.ts): a fade of 300 ms, the engine not loaded for it. The
// app warms the engine while the home loads (`warmWelcome`), so that on a first load it is there in time.
import type { RenderPreset } from '@slopesque/book';
import type { BookEngine } from '@slopesque/book-reader';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { cssVars, useEscape } from '../../../design';
import { reducedMotion } from '../../../lib/motion';
import { loadReader } from './reader';

/** The whole animation from the engine's start, its fade included (F-002). */
export const WELCOME_MS = 2500;
/** The fade into the home; under « reduce motion », the whole animation. */
export const WELCOME_FADE_MS = 400;
export const REDUCED_FADE_MS = 300;
/** The engine not there by then: the home without the animation. */
export const WELCOME_WAIT_MS = 2000;

let played = false;

/** Whether the animation plays now: on, and not yet played in this panel. */
export const welcomeDue = (splash: boolean): boolean => splash && !played;

/** The engine and its demo book (each import made once for the panel's life). */
const loadWelcome = () => Promise.all([loadReader(), import('@slopesque/book-reader/demo')]);

/** Starts loading the engine and its demo book while the home loads, when the animation will play with them: on, not
 *  yet played in this panel, motion not reduced. A failure is the animation's own to meet (it shows the home). */
export function warmWelcome(splash: boolean): void {
  if (welcomeDue(splash) && !reducedMotion()) void loadWelcome().catch(() => undefined);
}

/** The demo book, quicker than the reader's arrival: down in 0.6 s without turning on itself, its cover and a page
 *  turned in 0.65 s each. */
const quick = (p: RenderPreset): RenderPreset => ({
  ...p,
  intro: { ...p.intro, durationMs: 600, turns: 0 },
  curl: { ...p.curl, autoFlipMs: 650 },
});

export function Welcome({ onDone }: { onDone(): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [reduced] = useState(reducedMotion);
  const [leaving, setLeaving] = useState(false);
  /** The engine started (`data-engine`: the animation played, not a mere fade). */
  const [started, setStarted] = useState(false);
  const leave = useRef<(() => void) | null>(null);
  const done = useEffectEvent(onDone);

  useEffect(() => {
    played = true;
    let gone = false;
    let engine: BookEngine | null = null;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));
    const go = (fade: number) => {
      if (gone) return;
      gone = true;
      setLeaving(true);
      later(fade, () => done());
    };
    leave.current = () => go(reduced ? REDUCED_FADE_MS : WELCOME_FADE_MS);
    if (reduced) {
      later(0, () => go(REDUCED_FADE_MS));
    } else {
      later(WELCOME_WAIT_MS, () => engine === null && go(WELCOME_FADE_MS));
      void loadWelcome()
        .then(([reader, demo]) => {
          const c = canvas.current;
          if (gone || !c || !reader.webgl2Available()) return go(WELCOME_FADE_MS);
          const book = demo.demoBook({
            shape: 'square',
            title: 'Ma Petite Histoire',
            author: '',
            seed: 3,
            pages: 4,
            side: 1024,
          });
          engine = new reader.BookEngine({
            canvas: c,
            book: { ...book, preset: quick(book.preset) },
            keys: null,
            // its own clock, always: the test API (window.__MPH_TEST__) stays the preview's
            test: false,
            panel: true,
            reducedMotion: false,
            start: 2,
          });
          setStarted(true);
          // its 2.5 s counted from now, however long it was waited for
          later(WELCOME_MS - WELCOME_FADE_MS, () => go(WELCOME_FADE_MS));
        })
        .catch(() => go(WELCOME_FADE_MS));
    }
    return () => {
      gone = true;
      timers.forEach(clearTimeout);
      engine?.dispose();
    };
  }, [reduced]);

  useEscape(() => leave.current?.(), !leaving);
  useEffect(() => {
    if (leaving) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      leave.current?.();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [leaving]);

  return (
    <div
      className="mph-welcome"
      data-leaving={leaving || undefined}
      data-reduced={reduced || undefined}
      data-engine={started || undefined}
      style={cssVars({ 'mph-preview-fade': `${reduced ? REDUCED_FADE_MS : WELCOME_FADE_MS}ms` })}
      role="presentation"
      onClick={() => leave.current?.()}
    >
      <canvas ref={canvas} className="mph-preview-canvas" tabIndex={-1} aria-hidden="true" />
    </div>
  );
}
