// The ?kit page (dev only: `pnpm dev`, then http://localhost:23173/?kit): every piece of the library with its
// variants, light and dark side by side — two frames of this page, `?kit=light` and `?kit=dark`. Left out of the
// build (main.tsx imports it under import.meta.env.DEV); its sheet (kit.css, every rule under the kit's classes) is in
// app/styles.ts like the others.
import type { ReactNode } from 'react';
import { KitControls } from './KitControls';
import { KitDisplay } from './KitDisplay';
import { KitOverlays } from './KitOverlays';
import { KitTokens } from './KitTokens';

function KitBody({ theme }: { theme: string }) {
  return (
    <div className="kit">
      <div className="kit-head">
        <h1>Slopesque — bibliothèque</h1>
        <span className="note">thème {theme}</span>
      </div>
      <KitTokens />
      <KitControls />
      <KitDisplay />
      <KitOverlays />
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
