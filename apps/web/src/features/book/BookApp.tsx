// « Ma Petite Histoire » (openspec add-book-app), the apps' registry's entry point (its own chunk): the books of whose
// apps these are — one store per server and account, opened once (« Chargement… » meanwhile, the apps' stage's) —,
// then the home or the studio (Library). Another account or server: another store, the app started again.
import { use } from 'react';
import { LoadingState } from '../../design';
import { useAppsScope } from '../apps/api';
import { Library } from './Library';
import { booksOf } from './storage';

function Scoped({ scope }: { scope: string }) {
  return <Library scope={scope} store={use(booksOf(scope))} />;
}

export function BookApp() {
  const scope = useAppsScope();
  return scope ? <Scoped key={scope} scope={scope} /> : <LoadingState>Chargement…</LoadingState>;
}
