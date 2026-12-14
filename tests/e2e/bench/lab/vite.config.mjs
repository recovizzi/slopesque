// The Vite configuration of the book benches' pages (book-raster.mjs, book-tiptap.mjs): the app's own sources — the
// rendered document, the Texte riche editor, every stylesheet — mounted by small pages of this folder, outside the
// extension's build. React and the app's packages are resolved from apps/web (dedupe), the JSX by esbuild.
import { createRequire } from 'node:module';
import path from 'node:path';

const fromWeb = createRequire(path.resolve(import.meta.dirname, '../../../../apps/web/package.json'));
/** React's entries as apps/web resolves them: the pages of this folder import it too, one copy for both. */
const react = ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client'].map(id => ({
  find: new RegExp(`^${id}$`),
  replacement: fromWeb.resolve(id),
}));

const ROOT = path.resolve(import.meta.dirname, '../../../..');

export default {
  root: import.meta.dirname,
  esbuild: { jsx: 'automatic' },
  resolve: { alias: react, dedupe: ['react', 'react-dom'] },
  define: { __EXT_VERSION__: JSON.stringify('0.0.0'), __RELEASE__: 'false' },
  server: { fs: { allow: [ROOT] }, strictPort: true },
  logLevel: 'warn',
};
