// The first launch (openspec: player-account): the code drawn for me, before any room; the server's address; then
// « Continuer avec ce code », or a code I already have, or one I choose.
import { connect } from '../../app/net';
import { useStore } from '../../app/store';
import { Button, PageCard, Icon, Stack } from '../../design';
import { ServerField } from './ServerField';
import { CodeBox } from './CodeBox';

export function Welcome({ code, onChange }: { code: string; onChange: (mode: 'resume' | 'new') => void }) {
  const setDevice = useStore(s => s.setDevice);
  return (
    <PageCard tone="accent" className="welcome" title="Bienvenue sur Slopesque">
      <p>
        Voici ton <b>code utilisateur</b>. Il remplace compte et mot de passe : il relie ton pseudo, ta couleur, tes
        photos et tes résultats.
      </p>
      <CodeBox code={code} />
      <ServerField onPage />
      <Stack as="ul" gap={3} className="welcome-points">
        <li>
          <Icon name="key" size={16} />
          <span>
            <b>Note-le</b> : sur un autre appareil, ce code te rend ton compte.
          </span>
        </li>
        <li>
          <Icon name="lock" size={16} />
          <span>
            <b>Garde-le pour toi</b> : qui le connaît prend ton compte.
          </span>
        </li>
        <li>
          <Icon name="reset" size={16} />
          <span>Tu pourras le changer à tout moment : Profil → Compte.</span>
        </li>
      </Stack>
      <Button
        size="big"
        onClick={() => {
          setDevice({ code });
          connect();
        }}
      >
        Continuer avec ce code
      </Button>
      <Stack dir="row" wrap justify="center">
        <Button variant="ghost" onClick={() => onChange('resume')}>
          J'ai déjà un code
        </Button>
        <Button variant="ghost" onClick={() => onChange('new')}>
          Choisir mon code
        </Button>
      </Stack>
    </PageCard>
  );
}
