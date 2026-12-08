// ?kit: the whole card tables at a stage's size — the results of each game over the table, in front of the seats
// (Tarot at 5 with two rows of seats, Coinche, Texas Hold'em, Trou du cul; the robots' icon on their lines), and the
// tricks seen again in front of the seats (a Tarot player's tricks; the Coinche's last trick) — at the panel's usual
// width and at its narrowest (openspec card-games, « Résultats d'une donne au premier plan », « Plis revus au premier
// plan »). Static data (table-states.ts).
import type { ReactNode } from 'react';
import { cssVars, ScrollArea } from '../../../design';
import { CoincheTable } from '../../../features/cards/coinche/CoincheTable';
import { HoldemTable } from '../../../features/cards/holdem/HoldemTable';
import { TarotTable } from '../../../features/cards/tarot/TarotTable';
import { TdcTable } from '../../../features/cards/tdc/TdcTable';
import { KitItem } from '../parts';
import { coincheDone, coincheTricks, holdemDone, kitWho, tarotDone, tarotTricks, tdcDone } from './table-states';
import { KIT_ACT, KIT_WIDTHS } from './tarot-states';

export const title = 'Table : résultats et plis revus';
export const order = 70;

const SEATS = { free: 0, total: 4, mine: false, hand: false, takes: '', full: true, waits: false };
const NONE: ReadonlySet<string> = new Set();
const coinche = coincheDone(),
  tarotEnd = tarotDone(),
  tarotTrick = tarotTricks();
const TABLES: { id: string; name: string; table: ReactNode }[] = [
  {
    id: 'tarot-results',
    name: 'Tarot à 5 : la donne chutée',
    table: (
      <TarotTable
        t={tarotEnd}
        table={tarotEnd.seats}
        me="me"
        host
        who={kitWho}
        late={null}
        seats={SEATS}
        showLast={false}
        wonView={null}
        showTricks
        act={KIT_ACT}
      />
    ),
  },
  {
    id: 'coinche-results',
    name: 'Coinche : nous chutons',
    table: (
      <CoincheTable
        g={coinche.g}
        me="me"
        host
        who={kitWho}
        late={null}
        seats={SEATS}
        showLast={false}
        wonView={null}
        count
        next={coinche.next}
        act={KIT_ACT}
      />
    ),
  },
  {
    id: 'holdem-results',
    name: "Texas Hold'em : la partie finie",
    table: (
      <HoldemTable
        g={holdemDone()}
        me="me"
        host
        who={kitWho}
        late={null}
        seats={SEATS}
        fresh={NONE}
        pay={false}
        act={KIT_ACT}
      />
    ),
  },
  {
    id: 'tdc-results',
    name: 'Trou du cul : la manche finie',
    table: <TdcTable t={tdcDone()} me="me" host who={kitWho} paid={kitWho} late={null} seats={SEATS} act={KIT_ACT} />,
  },
  {
    id: 'tarot-tricks',
    name: 'Tarot : les plis de Biscotte revus',
    table: (
      <TarotTable
        t={tarotTrick}
        table={tarotTrick.seats}
        me="me"
        host
        who={kitWho}
        late={null}
        seats={SEATS}
        showLast={false}
        wonView="p2"
        showTricks
        act={KIT_ACT}
      />
    ),
  },
  {
    id: 'coinche-tricks',
    name: 'Coinche : le dernier pli revu',
    table: (
      <CoincheTable
        g={coincheTricks()}
        me="me"
        host
        who={kitWho}
        late={null}
        seats={SEATS}
        showLast={false}
        wonView="p3"
        count={false}
        next={null}
        act={KIT_ACT}
      />
    ),
  },
];

export default function TableLayers() {
  return (
    <div className="kit-bids">
      {KIT_WIDTHS.map(width => (
        <div key={width.id} className="kit-bids-width">
          <h3>{width.name}</h3>
          <div className="kit-row">
            {TABLES.map(tb => (
              <KitItem key={tb.id} label={tb.name}>
                <ScrollArea
                  className="kit-stage"
                  viewClassName="kit-stage-view"
                  style={cssVars({ w: `${width.w}px` })}
                  data-shot={`${tb.id}-${width.id}`}
                >
                  {tb.table}
                </ScrollArea>
              </KitItem>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
