// The access to every site, as a component reads it (lib/site-access.ts): given or not, kept up to date.
import { useSyncExternalStore } from 'react';
import { sitesAccess } from '../lib/site-access';

export const useSitesAccess = () => useSyncExternalStore(sitesAccess.subscribe, sitesAccess.get, () => false);
