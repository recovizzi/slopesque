// « Voir le livre » and the home's welcome animation (openspec add-book-app, T-104): the 3D engine's hosts. The engine
// (@slopesque/book-reader) is loaded on demand by them only: what the rest of the app imports from here holds none of
// it (its types aside).
export { BookPreview, type BookPreviewProps } from './BookPreview';
export { togglesPreview } from './keys';
export { StoredPreview, type StoredPreviewProps } from './StoredPreview';
export { Welcome, welcomeDue } from './Welcome';
