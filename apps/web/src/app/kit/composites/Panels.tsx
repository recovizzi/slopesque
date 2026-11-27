// ?kit: Panel (its tones and paddings) and PanelHead.
import { Panel, PanelHead } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Panel, PanelHead';
export const order = 80;

export default function Panels() {
  return (
    <>
      <div className="kit-row kit-panels">
        {(['plain', 'sunken', 'accent', 'ok', 'danger', 'dashed'] as const).map(tone => (
          <KitItem key={tone} label={tone}>
            <Panel tone={tone}>
              <PanelHead title="Un vote" />
              <span>Le contenu du panneau.</span>
            </Panel>
          </KitItem>
        ))}
      </div>
      <div className="kit-row kit-panels">
        {(['xs', 'sm', 'lg'] as const).map(pad => (
          <KitItem key={pad} label={`pad ${pad}`}>
            <Panel pad={pad}>Remplissage {pad}</Panel>
          </KitItem>
        ))}
        <KitItem label="elevated, icône, aside">
          <Panel elevated>
            <PanelHead icon="users" title="Sondage" aside="2/4" />
            Une ombre légère.
          </Panel>
        </KitItem>
      </div>
    </>
  );
}
