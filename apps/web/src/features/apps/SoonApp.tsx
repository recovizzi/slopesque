// An app not made yet, opened as an empty shell: only in the development build when the device asks for it (lib/
// app-memory.ts trySoon: the end-to-end test of the rule of 5 while one app only is ready; design.md, decision 6).
import { EmptyState } from '../../design';

export function SoonApp() {
  return (
    <EmptyState icon="apps" framed>
      Bientôt ici.
    </EmptyState>
  );
}
