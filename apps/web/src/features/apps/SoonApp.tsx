// The body of an app announced before it exists (a « Bientôt » entry of the catalogue, which is otherwise never
// opened): an empty shell, only in the development build when the device asks for it (lib/app-memory.ts trySoon).
import { EmptyState } from '../../design';

export function SoonApp() {
  return (
    <EmptyState icon="apps" framed>
      Bientôt ici.
    </EmptyState>
  );
}
