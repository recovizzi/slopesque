// An integration in the game area (openspec: web-integration): Low Tide framed as it is, after a check that its page
// answers; a page that doesn't answer is replaced by an explanation (« Réessayer », the host's « Revoir l'adresse »).
import { ACTIVITY_NAMES } from '@slopesque/shared';
import { useEffect, useState } from 'react';
import { useStore } from '../../app/store';
import { Button, PageCard, IconButton, LinkButton, LoadingState, ScrollArea, StageHead } from '../../design';
import * as I from './integrations';

export function WebStage({ onSettings }: { onSettings: () => void }) {
  const room = useStore(s => s.room)!,
    me = useStore(s => s.account)!.id;
  const url = I.urlOf(room.web),
    host = room.hostId === me,
    hostName = room.members.find(m => m.id === room.hostId)?.name ?? "L'hôte";
  const [probed, setProbed] = useState<{ at: string; ok: boolean }>(),
    [tries, setTries] = useState(0),
    [reload, setReload] = useState(0);
  // the probe's answer counts for the address and the attempt it was made for; any other: checking
  const at = `${tries}|${url}`;
  useEffect(() => {
    void I.probe(url).then(ok => setProbed({ at, ok }));
  }, [url, at]);
  const state = probed?.at !== at ? 'checking' : probed.ok ? 'ok' : 'down';
  const h = new URL(url).host;
  return (
    <div className="web-stage">
      <StageHead
        variant="bar"
        className="web-bar"
        title={ACTIVITY_NAMES.lowtide}
        sub={
          <span className="web-host" title={url}>
            {h}
          </span>
        }
        tools={
          <>
            <IconButton
              icon="reset"
              size="sm"
              label="Recharger"
              title="Recharger la page"
              onClick={() => setReload(reload + 1)}
            />
            <LinkButton variant="ghost" size="sm" href={url} external>
              Ouvrir dans un onglet
            </LinkButton>
          </>
        }
      >
        {h.endsWith('ngrok-free.app') && (
          <span className="web-tip">ngrok : clique « Visit Site » la première fois</span>
        )}
      </StageHead>
      {state === 'ok' ? (
        <iframe
          key={reload}
          className="web-frame"
          src={url}
          title="Low Tide"
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock allow-modals"
          allow="fullscreen; autoplay; gamepad; clipboard-write"
        />
      ) : (
        <ScrollArea className="web-state-scroll" viewClassName="web-state">
          {state === 'checking' ? (
            <PageCard>
              <LoadingState>Connexion à Low Tide…</LoadingState>
            </PageCard>
          ) : (
            <PageCard tone="offline" className="web-down-card" title="Low Tide ne répond pas">
              <p>
                Aucune réponse de <code>{url}</code>. Le jeu est peut-être arrêté, ou son adresse a changé.
              </p>
              <p>
                {host
                  ? "Revois l'adresse de Low Tide dans Paramètres → Partie : la nouvelle sera vérifiée avant d'être enregistrée."
                  : `${hostName} (l'hôte) doit revoir l'adresse de Low Tide. En attendant, le reste du salon fonctionne.`}
              </p>
              {host && (
                <Button size="big" onClick={onSettings}>
                  Revoir l'adresse
                </Button>
              )}
              <Button
                variant={host ? 'ghost' : 'primary'}
                size={host ? 'md' : 'big'}
                icon="reset"
                onClick={() => setTries(tries + 1)}
              >
                Réessayer
              </Button>
            </PageCard>
          )}
        </ScrollArea>
      )}
    </div>
  );
}
