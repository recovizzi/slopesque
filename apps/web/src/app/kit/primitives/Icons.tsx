// ?kit: every icon (design/primitives/icons.tsx), by its name.
import { Icon, type IconName } from '../../../design';
import { ICONS } from '../../../design/primitives/icons';

export const title = 'Icon';
export const order = 90;

export default function Icons() {
  return (
    <div className="kit-icons">
      {(Object.keys(ICONS) as IconName[]).map(n => (
        <div key={n}>
          <Icon name={n} />
          {n}
        </div>
      ))}
    </div>
  );
}
