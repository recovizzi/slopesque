// ?kit: Equalizer — the sound's bars while a sound plays (moving), muted (grey), paused (three flat dots).
import { Equalizer } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Equalizer';
export const order = 71;

export default function Equalizers() {
  return (
    <div className="kit-row">
      <KitItem label="joue">
        <Equalizer on />
      </KitItem>
      <KitItem label="coupé">
        <Equalizer on muted />
      </KitItem>
      <KitItem label="en pause">
        <Equalizer on={false} />
      </KitItem>
    </div>
  );
}
