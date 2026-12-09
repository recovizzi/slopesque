// The server refused my code (unknown, replaced), too many tries, or this version of the extension — older than the
// server accepts, or newer than the server speaks (openspec: update-protocol-v2, decision 7): its page instead of the
// room, and the way out. The connection is closed on such a refusal: none of these pages retries on its own.
import { behindSide, PROTOCOL_VERSION, type ServerVersions } from '@slopesque/shared';
import { connect } from '../net';
import { useStore } from '../store';
import { EXT_VERSION } from '../version';
import { Button, PageCard, LinkButton, Note } from '../../design';
import type { CodeMode } from '../../features/account/model';

const RELEASES = 'https://github.com/recovizzi/slopesque/releases/latest';

/** This extension speaks a newer protocol than the server: the server must be updated, not the extension. */
function ServerBehind({ versions }: { versions: ServerVersions }) {
  const server = useStore(s => s.device.server);
  return (
    <PageCard tone="offline" className="outdated" title="Le serveur n'est pas encore à jour">
      <p>
        Cette version de l'extension ({EXT_VERSION}) est plus récente que le serveur, en version {versions.version} : il
        ne la comprend pas encore, alors elle ne s'y connecte pas.
      </p>
      <p>Un admin du serveur doit le mettre à jour. Ton compte et tes salons y sont gardés.</p>
      <Button size="big" icon="reset" onClick={() => connect()}>
        Réessayer
      </Button>
      <Note className="outdated-note">
        {server} · protocole {versions.protocol} (l'extension : {PROTOCOL_VERSION})
      </Note>
    </PageCard>
  );
}

export function FatalPage({ onCode }: { onCode: (m: CodeMode) => void }) {
  const fatal = useStore(s => s.fatal),
    versions = useStore(s => s.versions);
  if (fatal === 'protocol' && versions && behindSide(versions.protocol, PROTOCOL_VERSION) === 'server')
    return <ServerBehind versions={versions} />;
  if (fatal === 'protocol' || fatal === 'outdated')
    // blocking: this extension is older than the server accepts, or speaks an older protocol
    return (
      <PageCard tone="offline" className="outdated" title="Mets l'extension à jour">
        <p>
          Cette version de l'extension ({EXT_VERSION}) n'est plus prise en charge par le serveur
          {versions ? ` : il demande la ${versions.minExtension} ou plus récente` : ''}.
        </p>
        <LinkButton size="big" href={versions?.downloadUrl ?? RELEASES} external>
          Télécharger la dernière version
        </LinkButton>
        <Note className="outdated-note">
          Puis recharge l'extension (↻ dans la page des extensions du navigateur). Ton compte et tes salons sont gardés
          sur le serveur.
        </Note>
      </PageCard>
    );
  if (fatal === 'limited')
    return (
      <PageCard tone="offline" title="Trop d'essais">
        <p>Le serveur a reçu trop de codes inconnus depuis ta connexion. Réessaie dans une minute.</p>
        <Button size="big" icon="reset" onClick={() => connect()}>
          Réessayer
        </Button>
      </PageCard>
    );
  const code = fatal === 'code';
  return (
    <PageCard tone="unknown" title={code ? 'Code invalide' : 'Ce code a été remplacé'}>
      <p>
        {code
          ? "Ce code utilisateur n'est pas valable."
          : 'Ton code a été renouvelé sur un autre appareil (ou par un admin) : tape le nouveau (Profil → Compte sur ton autre appareil).'}
      </p>
      <Button size="big" onClick={() => onCode('resume')}>
        J'ai le nouveau code
      </Button>
      <Button variant="ghost" onClick={() => onCode('new')}>
        Repartir de zéro
      </Button>
    </PageCard>
  );
}
