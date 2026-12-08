// ?kit: StageLayout — a head, the area that takes the room left, the actions; in a box that is the `stage` container.
import { Button, Note, ScrollArea, StageActions, StageHead, StageLayout, StageWord } from '../../../design';

export const title = 'StageLayout (scène)';
export const order = 20;
const none = () => undefined;

export default function StageLayoutDemo() {
  return (
    <div className="kit-row">
      {['kit-stage', 'kit-stage wide'].map(box => (
        <ScrollArea key={box} className={box} viewClassName="kit-stage-view">
          <StageLayout
            head={<StageHead title="Sondage" sub="Sondage 1 · hôte Léa" />}
            actions={
              <StageActions>
                <StageWord>« Chaud »</StageWord>
                <Button size="big" onClick={none}>
                  Valider
                </Button>
              </StageActions>
            }
          >
            <div className="kit-stage-area">zone centrale</div>
          </StageLayout>
        </ScrollArea>
      ))}
      <Note>À droite, une scène large et basse : la zone à gauche, le reste à droite.</Note>
    </div>
  );
}
