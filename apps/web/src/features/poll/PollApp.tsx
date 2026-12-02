// The Sondage as a personal app (openspec add-personal-apps; its content: add-poll-app): the entry point the apps'
// registry loads on its first opening (features/apps/registry.ts), its own chunk. A placeholder until the standalone
// composer (compose/PollComposer.tsx) is wired here.
import { EmptyState } from '../../design';

export function PollApp() {
  return (
    <EmptyState icon="vote" framed>
      Le Sondage arrive…
    </EmptyState>
  );
}
