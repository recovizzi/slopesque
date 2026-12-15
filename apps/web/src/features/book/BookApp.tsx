// « Ma Petite Histoire » (openspec add-book-app), the apps' registry's entry point (its own chunk): the books of whose
// apps these are — one store per server and account, opened once (« Chargement… » meanwhile) —, then the home or the
// studio (Library). Another account or server: another store, the app started again. While the store opens, the
// welcome animation's engine is on its way when it will play (warmWelcome).
import { Suspense, use, useEffect } from 'react';
import { LoadingState } from '../../design';
import { useAppsScope } from '../apps/api';
import { Library } from './Library';
import { warmWelcome } from './preview';
import { loadSettings } from './settings';
import { booksOf } from './storage';

function Scoped({ scope }: { scope: string }) {
  return <Library scope={scope} store={use(booksOf(scope))} />;
}

export function BookApp() {
  const scope = useAppsScope();
  useEffect(() => {
    if (scope) warmWelcome(loadSettings(scope).splash);
  }, [scope]);
  const loading = <LoadingState>Chargement…</LoadingState>;
  return scope ? (
    <Suspense fallback={loading}>
      <Scoped key={scope} scope={scope} />
    </Suspense>
  ) : (
    loading
  );
}
