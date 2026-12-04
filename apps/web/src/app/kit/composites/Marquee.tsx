// ?kit: Marquee — a row of the 22 trumps that scrolls on forever while the pointer is over it (or over its parent),
// and stops where it is; one row that does not move (`run="off"`: a button's face). Under « réduire les animations »:
// one row to scroll oneself. Static data.
import { Marquee } from '../../../design';
import { TrumpCard } from '../../../features/cards/tarot/TarotCard';
import { KitItem, TRUMPS } from '../parts';

export const title = 'Marquee (rangée qui défile)';
export const order = 86;

const row = (size: string) => TRUMPS.map(n => <TrumpCard key={n} n={n} className={size} />);

export default function MarqueeDemo() {
  return (
    <div className="kit-marquees">
      <KitItem label="au survol (24 s le tour)">
        <Marquee>{row('kit-mini')}</Marquee>
      </KitItem>
      <KitItem label="au survol du parent, plus vite (8 s)">
        <div className="kit-marquee-parent">
          <span>Survolez la ligne</span>
          <Marquee duration={8}>{row('kit-mini')}</Marquee>
        </div>
      </KitItem>
      <KitItem label="run=off">
        <Marquee run="off">{row('kit-micro')}</Marquee>
      </KitItem>
    </div>
  );
}
