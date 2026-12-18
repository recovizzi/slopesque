// Where the rich layers' pictures are made (openspec add-book-app design.md § 5, D-13, T-151, T-157, T-159): the job
// on the queue's stage rendered by the Texte riche's own view (BookDocView: the same elements and styles as the writing
// box) in a hidden container at the box's exact size, out of the view; once its fonts are loaded and its pictures
// decoded, its fitting measured (`fitScale`, the same measure as while it is written) and set, then its picture made
// by our serializer (serialize.ts). Mounted once by the studio.
import { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { BookDocView, fitScale } from '../../richtext';
import { rasterQueue, type RasterQueue } from './queue';
import { pictureOf } from './serialize';

const FRAME = 'mph-raster';

/** The pictures' decoding and the fonts' loading of the element. */
async function settled(el: HTMLElement) {
  await Promise.all([...el.querySelectorAll('img')].map(img => img.decode().catch(() => undefined)));
  await document.fonts.ready;
}

export function RasterStage({ queue = rasterQueue }: { queue?: RasterQueue }) {
  const waiting = useSyncExternalStore(
    l => queue.subscribe(l),
    () => queue.current(),
  );
  useEffect(() => queue.attach(), [queue]);
  useEffect(() => {
    if (!waiting) return;
    let live = true;
    const { job } = waiting;
    void (async () => {
      try {
        await job.ready();
        const box = document.querySelector<HTMLElement>(`.${FRAME} .rt-box`);
        const doc = box?.querySelector<HTMLElement>('.rt-doc');
        if (!box || !doc) throw new Error('nothing on the stage');
        await settled(box);
        const scale = job.fit ? fitScale(doc, job.box.h) : 1;
        doc.style.setProperty('--book-scale', String(scale));
        await document.fonts.ready;
        const blob = await pictureOf(box, { w: job.box.w, h: job.box.h, scale: 1, fonts: job.fonts });
        if (live) queue.finish(waiting, { ok: true, value: { blob, scale } });
      } catch (error) {
        if (live) queue.finish(waiting, { ok: false, error });
      }
    })();
    return () => {
      live = false;
    };
  }, [waiting, queue]);
  if (!waiting) return null;
  const { job } = waiting;
  return createPortal(
    <div className={FRAME} aria-hidden="true">
      <BookDocView doc={job.doc} pictures={job.pictures} look={job.look} box={job.box} />
    </div>,
    document.body,
  );
}
