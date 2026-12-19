// The preview's own error boundary (openspec add-book-app, book-app « Voir le livre »): an engine that does not load
// (its chunk refused, a network failure) or that fails while it is made says so in the preview's place only — the
// studio, « Terminer » and the home stay —, with « Réessayer », which renders it again, the engine asked anew
// (`onRetry`: reader.ts keeps no failure), and « Fermer » when the preview covers its host, open. Escape and the
// preview's keys close it then, as `CloseKeys` does while the engine comes: never the panel behind. The error itself
// is logged by the root (main.tsx, onCaughtError).
import { Component, type ReactNode } from 'react';
import { Button, EmptyState, useEscape } from '../../../design';
import { useToggleKeys } from './hooks';

/** What the preview says in its place. */
export const PREVIEW_FAILED = 'L’aperçu 3D n’a pas pu se charger.';

/** Escape and the preview's keys (Ctrl+Entrée) close the preview while it is shown without its book. */
export function CloseKeys(p: { onClose(): void }) {
  useEscape(p.onClose);
  useToggleKeys(true, p.onClose);
  return null;
}

interface Props {
  children: ReactNode;
  /** The engine asked again (« Réessayer »), before the preview renders anew. */
  onRetry(): void;
  /** The preview closed (« Fermer », Escape; none: it is inside its host's box, or closed). */
  onClose?: () => void;
}

export class PreviewBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <EmptyState
        icon="book"
        className="mph-preview-failed"
        action={
          <>
            <Button
              size="sm"
              onClick={() => {
                this.props.onRetry();
                this.setState({ failed: false });
              }}
            >
              Réessayer
            </Button>
            {this.props.onClose && (
              <>
                <CloseKeys onClose={this.props.onClose} />
                <Button size="sm" variant="ghost" onClick={this.props.onClose}>
                  Fermer
                </Button>
              </>
            )}
          </>
        }
      >
        {PREVIEW_FAILED}
      </EmptyState>
    );
  }
}
