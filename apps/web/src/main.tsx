// The panel's app. Inside the extension (or with ?preview, or in `pnpm dev`) the game; opened as a plain web page,
// « Installer l'extension »; with ?kit, in `pnpm dev` or the kit's own build (`vite build --mode kit`), the component
// library (app/kit); with ?draw-lab, in `pnpm dev` and the kit build only, the drawing editor alone (features/draw/lab);
// with ?book-lab, the same way, the book's 3D engine and its settings (features/book/lab).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RELEASES_URL } from '@slopesque/shared';
import './app/styles';
import './app/chat-lines';
import { App } from './app/App';
import { loadDevice } from './lib/device';
import { followPanel } from './lib/panel-shown';
import { connect } from './app/net';
import { keepConnectedWhileShown } from './app/presence';
import { keepChatOnDevice } from './app/room-session';
import { useStore } from './app/store';
import { LinkButton, Note } from './design';

const root = document.getElementById('app')!;
/** What a render that throws is logged with: the app's own boundary shows the failure (caught), the rest is uncaught. */
const logging = {
  onUncaughtError: (error: unknown) => console.error('Uncaught error while rendering', error),
  onCaughtError: (error: unknown) => console.error('Error caught by a boundary', error),
};
const params = new URLSearchParams(location.search);
const inExtension = /^(chrome|moz)-extension:$/.test(location.protocol);

if (inExtension && !params.has('embed')) document.body.classList.add('popup');
if ((import.meta.env.DEV || import.meta.env.MODE === 'kit') && params.has('kit')) {
  // left out of the extension's build (MODE 'production': the branch, its chunk and its stylesheets are dropped)
  await import('./app/dev-styles');
  createRoot(root).render((await import('./app/kit/Kit')).kitPage(params.get('kit') ?? ''));
} else if ((import.meta.env.DEV || import.meta.env.MODE === 'kit') && params.has('draw-lab')) {
  await import('./app/dev-styles');
  createRoot(root).render((await import('./features/draw/lab/DrawLab')).drawLab(params));
} else if ((import.meta.env.DEV || import.meta.env.MODE === 'kit') && params.has('book-lab')) {
  await import('./app/dev-styles');
  createRoot(root).render((await import('./features/book/lab/BookLab')).bookLab(params));
} else if (inExtension || import.meta.env.DEV || params.has('preview')) {
  useStore.getState().set({ device: await loadDevice() });
  if (useStore.getState().device.code) connect();
  // several tabs with the panel: only the visible one stays connected (a hidden one lets go after 30 s, panel-persistence);
  // the panel hidden, kept alive by its sound, the same (keep-panel-alive)
  followPanel();
  keepChatOnDevice();
  keepConnectedWhileShown();
  createRoot(root, logging).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
} else {
  document.body.classList.add('install');
  createRoot(root).render(
    <main className="install-card">
      <h1>Slopesque</h1>
      <p>Ce jeu se joue depuis l'extension de navigateur.</p>
      <LinkButton size="big" href={RELEASES_URL} external>
        Installer l'extension
      </LinkButton>
      <Note>Chrome, Edge, Brave et Firefox. Une fois installée, clique sur son icône dans la barre d'outils.</Note>
    </main>,
  );
}
