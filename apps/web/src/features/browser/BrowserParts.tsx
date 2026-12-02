// What the Navigateur shows instead of a site (openspec: add-browser-app): its default background — the app's icon on
// a soft halo of its colour, a line of help, the bookmarks to open with a click — and the card of a site it can't show
// (« Site incompatible ou injoignable »): a site refusing the frame, a page http under an https one, a site that
// didn't load; each with « Ouvrir dans un nouvel onglet » — a site refusing the frame, with « Afficher quand même » too
// while the bypass isn't given (bypass.ts).
import { Button, Icon, LinkButton, Note, PageCard, ScrollArea, Stack } from '../../design';
import { hostOf } from '../../lib/address';
import type { FrameError } from './tracking';

export function BrowserHome({ bookmarks, onOpen }: { bookmarks: readonly string[]; onOpen: (url: string) => void }) {
  return (
    <ScrollArea className="browser-home-scroll" viewClassName="browser-home">
      <span className="browser-home-icon" aria-hidden="true">
        <Icon name="globe" />
      </span>
      <h2 className="browser-home-title">Ouvre un site</h2>
      <Note align="center">Écris son adresse ci-dessus, par exemple fr.wikipedia.org.</Note>
      {bookmarks.length > 0 && (
        <Stack
          dir="row"
          wrap
          justify="center"
          gap={2}
          className="browser-home-marks"
          aria-label="Tes signets"
          role="group"
        >
          {bookmarks.map(b => (
            <Button key={b} variant="ghost" size="sm" icon="bookmark" title={b} onClick={() => onOpen(b)}>
              {hostOf(b)}
            </Button>
          ))}
        </Stack>
      )}
    </ScrollArea>
  );
}

export interface Failure {
  kind: FrameError;
  url: string;
  detail: string;
}

const TITLES: Record<FrameError, string> = {
  refused: 'Ce site refuse d’être affiché ici',
  mixed: 'Une page http ne s’affiche pas ici quand la page ouverte est en https',
  failed: 'Ce site ne s’est pas chargé',
};

export function BrowserFailure({
  failure,
  onRetry,
  onBypass,
}: {
  failure: Failure;
  onRetry: () => void;
  /** A site refusing the frame, the bypass not given (bypass.ts): asks for it. */
  onBypass?: () => void;
}) {
  const { kind, url, detail } = failure;
  return (
    <ScrollArea className="browser-failure-scroll" viewClassName="browser-failure">
      <PageCard tone="offline" title={TITLES[kind]} className="browser-failure-card">
        <p>
          <code>{hostOf(url)}</code>{' '}
          {kind === 'refused'
            ? 'ne se laisse pas afficher dans un cadre (une protection du site). Change d’adresse ci-dessus, ou ouvre-le dans un nouvel onglet.'
            : kind === 'mixed'
              ? ': le navigateur bloque une page non sécurisée (http) dans une page sécurisée (https). Essaie son adresse en https, ou ouvre-la dans un nouvel onglet.'
              : `n’a pas répondu (${detail}). Vérifie l’adresse, ou réessaie.`}
        </p>
        <Stack dir="row" wrap justify="center" gap={3}>
          {kind === 'failed' && (
            <Button icon="reset" onClick={onRetry}>
              Réessayer
            </Button>
          )}
          {kind === 'refused' && onBypass && (
            <Button variant="primary" icon="eye" onClick={onBypass}>
              Afficher quand même
            </Button>
          )}
          <LinkButton variant={kind === 'failed' || onBypass ? 'ghost' : 'primary'} icon="external" href={url} external>
            Ouvrir dans un nouvel onglet
          </LinkButton>
        </Stack>
      </PageCard>
    </ScrollArea>
  );
}
