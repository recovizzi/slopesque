// The « Dessin » app (openspec add-draw-app), the apps' registry's entry point (its own chunk): the projects of whose
// apps these are (one store per server and account, opened once — « Chargement… » meanwhile, the apps' stage's), then
// the home or the editor (DrawProjects). Another account or server: another store, the app started again.
import { use } from 'react';
import { LoadingState } from '../../../design';
import { useApps } from '../../apps/store';
import { DrawProjects } from './DrawProjects';
import { projectsOf } from './storage';

function Scoped({ scope }: { scope: string }) {
  return <DrawProjects store={use(projectsOf(scope))} />;
}

export function DrawApp() {
  const scope = useApps(s => s.scope);
  return scope ? <Scoped key={scope} scope={scope} /> : <LoadingState>Chargement…</LoadingState>;
}
