// The home's list: the projects of the store, the most recently opened first, each one's thumbnail as an object URL
// (revoked when the list is read again or the home goes), and the space taken on the device; read again by `refresh`.
import { useCallback, useEffect, useState } from 'react';
import type { ProjectStore, ProjectSummary } from './storage';

export interface ListedProject extends ProjectSummary {
  /** The thumbnail's object URL, null without one. */
  url: string | null;
}

export function useProjectList(store: ProjectStore) {
  const [version, setVersion] = useState(0);
  const [list, setList] = useState<{ projects: ListedProject[]; usage: number | null } | null>(null);
  useEffect(() => {
    let live = true,
      urls: string[] = [];
    void Promise.all([store.list(), store.usage().catch(() => null)])
      .then(([all, usage]) => {
        if (!live) return;
        const projects = all.map(p => ({ ...p, url: p.thumb ? URL.createObjectURL(p.thumb) : null }));
        urls = projects.flatMap(p => (p.url ? [p.url] : []));
        setList({ projects, usage });
      })
      .catch(() => live && setList({ projects: [], usage: null }));
    return () => {
      live = false;
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, [store, version]);
  const refresh = useCallback(() => setVersion(v => v + 1), []);
  return { projects: list?.projects ?? [], usage: list?.usage ?? null, loaded: list !== null, refresh };
}
