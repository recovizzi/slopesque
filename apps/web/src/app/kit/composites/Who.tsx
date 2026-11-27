// ?kit: Who — a player's avatar and name.
import { Who } from '../../../design';

export const title = 'Who';
export const order = 40;

export default function WhoDemo() {
  return (
    <div className="kit-row">
      <Who name="Léa" hue={222} />
      <Who name="Tom" hue={12} />
    </div>
  );
}
