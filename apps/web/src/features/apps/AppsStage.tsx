// The open apps on the stage (openspec add-personal-apps, « Mode applications et mode salon »): each one mounted in its
// pane, in the order they were opened (a pane never moves: an iframe moved in the DOM would reload), hidden but for the
// one shown — they keep their state. Each app's code is its own chunk, loaded on its first opening (React.lazy, kept
// once loaded), « Chargement… » meanwhile; one that throws while rendering shows « Cette application a planté. » in its
// place (AppBoundary). An app that fills its pane (`layout: 'fill'`) has no ScrollArea around it.
import { createElement, lazy, Suspense } from 'react';
import { LoadingState, ScrollArea } from '../../design';
import { AppBoundary } from './AppBoundary';
import { byOpening } from './model';
import { APPS, findApp, type AppDef } from './catalog';
import { loaderOf } from './registry';
import { useApps } from './store';

/** Each app's view, made once (lazy: nothing is loaded before its first render). */
const VIEWS = new Map(APPS.map(a => [a.id, lazy(loaderOf(a.id).load)]));

function Pane({ app, shown }: { app: AppDef; shown: boolean }) {
  const view = VIEWS.get(app.id);
  const body = (
    <AppBoundary id={app.id}>
      <Suspense fallback={<LoadingState>Chargement…</LoadingState>}>{view && createElement(view)}</Suspense>
    </AppBoundary>
  );
  return (
    <section className="app-pane" hidden={!shown} aria-label={app.name} data-app={app.id}>
      {app.layout === 'fill' ? (
        <div className="app-pane-fill">{body}</div>
      ) : (
        <ScrollArea className="app-pane-scroll" viewClassName="app-pane-body">
          {body}
        </ScrollArea>
      )}
    </section>
  );
}

export function AppsStage() {
  const open = useApps(s => s.open),
    active = useApps(s => s.active);
  return (
    <div className="apps-stage">
      {byOpening(open).map(o => {
        const a = findApp(o.id);
        return a && <Pane key={o.id} app={a} shown={o.id === active} />;
      })}
    </div>
  );
}
