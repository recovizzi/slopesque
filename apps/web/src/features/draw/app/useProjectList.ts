// The home's list: the projects of the store, the most recently opened first, each one's thumbnail as an object URL
// (revoked when the list is read again or the home goes); read again by `refresh`.
import { useCallback, useEffect, useState } from 'react';
import type { ProjectStore, ProjectSummary } from './storage';

export interface ListedProject extends ProjectSummary {
  /** The thumbnail's object URL, null without one. */
  url: string | null;
}

export function useProjectList(store: ProjectStore) {
  const [version, setVersion] = useState(0);
  const [list, setList] = useState<ListedProject[] | null>(null);
  useEffect(() => {
    let live = true,
      urls: string[] = [];
    void store
      .list()
      .then(all => {
        if (!live) return;
        const projects = all.map(p => ({ ...p, url: p.thumb ? URL.createObjectURL(p.thumb) : null }));
        urls = projects.flatMap(p => (p.url ? [p.url] : []));
        setList(projects);
      })
      .catch(() => live && setList([]));
    return () => {
      live = false;
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, [store, version]);
  const refresh = useCallback(() => setVersion(v => v + 1), []);
  return { projects: list ?? [], loaded: list !== null, refresh };
}
