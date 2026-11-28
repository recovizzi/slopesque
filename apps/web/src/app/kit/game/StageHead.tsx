// ?kit: StageHead — full (title, sub-line, timer, tools), compact (the card table's band) and bar (an integration's).
import { hueColor } from '@slopesque/engines';
import { Button, Dot, Elapsed, IconButton, LinkButton, Note, StageHead, Timer } from '../../../design';

export const title = 'StageHead (en-tête de scène)';
export const order = 10;
const none = () => undefined;
const START = Date.now() - 65_000;

export default function StageHeadDemo() {
  return (
    <div className="kit-col kit-wide">
      <StageHead
        title="Le meilleur fromage ?"
        sub={
          <>
            Tour 2 · hôte <Dot color={hueColor(222)} />
            Léa
          </>
        }
        timer={<Timer ratio={0.6}>18 s</Timer>}
      />
      <StageHead
        title="Roulette"
        sub="Tirage 1 · hôte Léa"
        tools={
          <Button size="sm" variant="ghost" onClick={none}>
            Règles
          </Button>
        }
      />
      <StageHead
        variant="compact"
        title="Tarot"
        sub={
          <>
            Donne 3 · contrat <b>Garde</b> · à <b>Tom</b> de jouer
          </>
        }
        timer={<Elapsed since={START} title="Temps de jeu" />}
        tools={<IconButton icon="info" label="Règles du jeu" size="sm" onClick={none} />}
      />
      <StageHead
        variant="bar"
        title="Low Tide"
        sub="lowtide.example.org"
        tools={
          <>
            <IconButton icon="reset" size="sm" label="Recharger" onClick={none} />
            <LinkButton variant="ghost" size="sm" href="#" external>
              Ouvrir dans un onglet
            </LinkButton>
          </>
        }
      >
        <Note as="span">une note</Note>
      </StageHead>
    </div>
  );
}
