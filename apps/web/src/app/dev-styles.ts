// The stylesheets of the development pages, left out of the extension's build: the ?kit page and the drawing lab
// (`?draw-lab`), loaded by main.tsx only where it shows them (`pnpm dev` and the kit build). Their rules only apply
// under their own classes. Like app/styles.ts, the one place that imports a stylesheet.
import '../features/draw/lab/lab.css';
import './kit/kit.css';
import './kit/kit-cards.css';
import './kit/kit-glass.css';
import './kit/kit-decks.css';
import './kit/kit-draw.css';
