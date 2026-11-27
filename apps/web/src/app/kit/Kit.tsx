// The ?kit page: every piece of the library with its variants, sizes and states, light and dark side by side — two
// frames of this page, `?kit=light` and `?kit=dark` — then the card table's pieces. In `pnpm dev`
// (http://localhost:23173/?kit), and in the kit's own build (`vite build --mode kit`, tests/e2e/kit.mjs); left out of
// the extension's build (main.tsx imports it only then). Its sections are files (sections.ts: one per `.tsx` of
// tokens/, primitives/, composites/, game/, cards/); its sheet (kit.css, every rule under the kit's classes) is in
// app/styles.ts like the others.
import type { ReactNode } from 'react';
import { Note } from '../../design';
import { LAYERS, SECTIONS } from './sections';

function KitBody({ theme }: { theme: string }) {
  return (
    <div className="kit">
      <div className="kit-head">
        <h1>Slopesque — bibliothèque</h1>
        <Note as="span">{`thème ${theme}`}</Note>
      </div>
      {LAYERS.map(layer => {
        const sections = SECTIONS.filter(s => s.layer === layer.id);
        return (
          <div key={layer.id} className="kit-layer" data-kit-layer={layer.id}>
            <h1 className="kit-layer-title">{layer.title}</h1>
            {sections.length === 0 && <Note>Aucune pièce pour l'instant.</Note>}
            {sections.map(({ id, title, Demo }) => (
              <section key={id} data-kit={id}>
                <h2>{title}</h2>
                <Demo />
              </section>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** The kit page (main.tsx renders it): two frames (light, dark), or, inside a frame, the kit in its theme. */
export function kitPage(theme: string): ReactNode {
  if (theme !== 'light' && theme !== 'dark') {
    document.body.classList.add('kit-frames');
    return (
      <>
        <iframe src="?kit=light" title="Clair" />
        <iframe src="?kit=dark" title="Sombre" />
      </>
    );
  }
  document.documentElement.dataset.theme = theme;
  document.body.classList.add('kit', 'left-open', 'right-open'); // the drawers' demo open
  return <KitBody theme={theme === 'dark' ? 'sombre' : 'clair'} />;
}
