// What the Navigateur shows instead of a site (openspec: add-browser-app): its default background — the app's icon on
// a soft halo of its colour, a line of help, the bookmarks to open with a click — and the card of a site it can't show
// (« Site incompatible ou injoignable »): a site refusing the frame, a page http under an https one, a site that
// didn't load (an http one: its https version failed too, said); each with « Ouvrir dans un nouvel onglet » — a site
// refusing the frame, with « Afficher quand même » too while the access to every site isn't given (bypass.ts); given,
// the card says the refusal stays even so.
import { Button, Icon, LinkButton, Note, PageCard, ScrollArea, Stack } from '../../design';
import { hostOf } from '../../lib/address';
import type { Failure } from './attempt';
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

const TITLES: Record<FrameError, string> = {
  refused: 'Ce site refuse d’être affiché ici',
  mixed: 'Une page http ne s’affiche pas ici quand la page ouverte est en https',
  failed: 'Ce site ne s’est pas chargé',
};

/** Why the site isn't shown, after its name. */
function reason({ kind, detail, httpsFailed }: Failure, bypassOn: boolean): string {
  if (kind === 'refused')
    return bypassOn
      ? 'ne se laisse pas afficher dans un cadre, même avec l’accès à tous les sites. Ouvre-le dans un nouvel onglet, ou change d’adresse ci-dessus.'
      : 'ne se laisse pas afficher dans un cadre (une protection du site). Change d’adresse ci-dessus, ou ouvre-le dans un nouvel onglet.';
  if (kind === 'mixed')
    return httpsFailed
      ? ': sa version sécurisée (https) n’a pas répondu, et le navigateur bloque une page non sécurisée (http) dans une page sécurisée (https). Ouvre-la dans un nouvel onglet.'
      : ': le navigateur bloque une page non sécurisée (http) dans une page sécurisée (https). Essaie son adresse en https, ou ouvre-la dans un nouvel onglet.';
  return httpsFailed
    ? `n’a répondu ni en https ni en http (${detail}). Vérifie l’adresse, ou réessaie.`
    : `n’a pas répondu (${detail}). Vérifie l’adresse, ou réessaie.`;
}

export function BrowserFailure({
  failure,
  bypassOn,
  onRetry,
  onBypass,
}: {
  failure: Failure;
  /** The access to every site given (the bypass): a refusal it doesn't lift. */
  bypassOn: boolean;
  onRetry: () => void;
  /** A site refusing the frame, the access to every site not given (bypass.ts): asks for it, then opens it again. */
  onBypass?: () => void;
}) {
  const { kind, url } = failure;
  const bypass = kind === 'refused' && !bypassOn ? onBypass : undefined;
  return (
    <ScrollArea className="browser-failure-scroll" viewClassName="browser-failure">
      <PageCard tone="offline" title={TITLES[kind]} className="browser-failure-card">
        <p>
          <code>{hostOf(url)}</code> {reason(failure, bypassOn)}
        </p>
        <Stack dir="row" wrap justify="center" gap={3}>
          {kind === 'failed' && (
            <Button icon="reset" onClick={onRetry}>
              Réessayer
            </Button>
          )}
          {bypass && (
            <Button variant="primary" icon="eye" onClick={bypass}>
              Afficher quand même
            </Button>
          )}
          <LinkButton variant={kind === 'failed' || bypass ? 'ghost' : 'primary'} icon="external" href={url} external>
            Ouvrir dans un nouvel onglet
          </LinkButton>
        </Stack>
      </PageCard>
    </ScrollArea>
  );
}
