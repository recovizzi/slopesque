// ?kit: Timer — running, and urgent.
import { Timer } from '../../../design';

export const title = 'Timer';
export const order = 60;

export default function TimerDemo() {
  return (
    <div className="kit-col">
      <Timer ratio={0.6}>18 s</Timer>
      <Timer ratio={0.15} urgent>
        4 s
      </Timer>
    </div>
  );
}
