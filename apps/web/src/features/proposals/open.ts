// Opening Propositions on a proposition (openspec: add-proposals-app): the chat's publication line opens the app and
// reads it (`open`); the reader's « Modifier » asks the app to open its editor on it (`edit`). The request is the
// apps' API's (features/apps/open.ts), typed here, taken by the app (ProposalsApp: useAppRequest).
import { openApp } from '../apps/open';
import { APP } from './model';

export type ProposalsRequest = { open: number } | { edit: number };
declare module '../apps/open' {
  interface AppRequests {
    proposals: ProposalsRequest;
  }
}

/** The app opened (or shown) on a proposition, read in the reader. */
export const openProposal = (id: number) => openApp(APP, { open: id });
