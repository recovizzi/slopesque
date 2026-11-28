// La Coinche's announcements over the table (useCardsQueue shows each a moment): the bidding's end (who takes, the
// contract), a coinche or a surcoinche, the belote and the rebelote, the deal's end (made or fallen).
import type { Coinche as CO } from '@slopesque/engines';
import { Announce } from '../../../design';
import { Contract } from './CoincheCard';

type K = { value: number; suit: CO.Trump; mult: number };

export const ContractAnnounce = ({ name, k }: { name: string; k: K }) => (
  <Announce className="take co-announce" kicker="Fin des enchères" highlight={<Contract k={k} />}>
    {`${name} prend`}
  </Announce>
);

export const CoincheAnnounce = ({ name, sur }: { name: string; sur: boolean }) => (
  <Announce
    className="take co-announce co-coinche"
    kicker={sur ? '×4' : '×2'}
    highlight={sur ? 'Surcoinche !' : 'Coinche !'}
  >
    {name}
  </Announce>
);

export const BeloteAnnounce = ({ name, said }: { name: string; said: number }) => (
  <Announce
    className="take co-announce"
    kicker="Roi et Dame d'atout : 20 points"
    highlight={said > 1 ? 'Rebelote !' : 'Belote !'}
  >
    {name}
  </Announce>
);

export const DealAnnounce = ({ made, k }: { made: boolean; k: K }) => (
  <Announce className="take" kicker="Fin de la donne" highlight={made ? 'Contrat rempli' : 'Chute !'}>
    <Contract k={k} />
  </Announce>
);
