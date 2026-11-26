// La Coinche's announcements over the table (useCardsQueue shows each a moment): the bidding's end (who takes, the
// contract), a coinche or a surcoinche, the belote and the rebelote, the deal's end (made or fallen).
import type { Coinche as CO } from '@slopesque/engines';
import { Contract } from './CoincheCard';

type K = { value: number; suit: CO.Trump; mult: number };

export const ContractAnnounce = ({ name, k }: { name: string; k: K }) => (
  <div className="announce-box take">
    <small>Fin des enchères</small>
    {`${name} prend`}
    <span className="ann-bid">
      <Contract k={k} />
    </span>
  </div>
);

export const CoincheAnnounce = ({ name, sur }: { name: string; sur: boolean }) => (
  <div className="announce-box take co-coinche">
    <small>{sur ? '×4' : '×2'}</small>
    {name}
    <span className="ann-bid">{sur ? 'Surcoinche !' : 'Coinche !'}</span>
  </div>
);

export const BeloteAnnounce = ({ name, said }: { name: string; said: number }) => (
  <div className="announce-box take">
    <small>Roi et Dame d'atout : 20 points</small>
    {name}
    <span className="ann-bid">{said > 1 ? 'Rebelote !' : 'Belote !'}</span>
  </div>
);

export const DealAnnounce = ({ made, k }: { made: boolean; k: K }) => (
  <div className="announce-box take">
    <small>Fin de la donne</small>
    <Contract k={k} />
    <span className="ann-bid">{made ? 'Contrat rempli' : 'Chute !'}</span>
  </div>
);
