// The error boundary around one application of the stage (openspec add-personal-apps, « Une application qui plante
// n'emporte pas le panneau »): an app that throws while rendering shows this in its place; the room, the chat and the
// other apps go on. « Réessayer » renders it again, « Fermer » asks to close it (AppDialogs). The error itself is
// logged by the root (main.tsx, onCaughtError).
import { Component, type ReactNode } from 'react';
import { Button, EmptyState } from '../../design';
import { useApps } from './store';

interface Props {
  id: string;
  children: ReactNode;
}

export class AppBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <EmptyState
        icon="apps"
        framed
        action={
          <>
            <Button size="sm" onClick={() => this.setState({ failed: false })}>
              Réessayer
            </Button>
            <Button size="sm" variant="ghost" onClick={() => useApps.getState().askClose(this.props.id)}>
              Fermer
            </Button>
          </>
        }
      >
        Cette application a planté.
      </EmptyState>
    );
  }
}
