// ?kit: Panel (its tones, paddings and custom properties) and PanelHead (an aside of several pieces).
import { cssVars, IconButton, Panel, PanelHead } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Panel, PanelHead';
export const order = 80;

const none = () => undefined;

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
        <KitItem label="--panel-gap, --panel-pad, --panel-line">
          <Panel
            style={cssVars({
              'panel-gap': 'var(--space-3)',
              'panel-pad': 'var(--space-4) var(--space-5)',
              'panel-line': 'var(--accent)',
            })}
          >
            <PanelHead
              title="photo.png"
              aside={
                <>
                  12 Ko
                  <IconButton icon="close" label="Annuler" size="sm" onClick={none} />
                </>
              }
            />
            Un panneau resserré.
          </Panel>
        </KitItem>
      </div>
    </>
  );
}
