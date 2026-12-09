// The Trou du cul's entry in the card games' registry (game.ts, games.ts): its table, its rules, its steps — the cards
// of each play fly to the pile —, its words in Partie and in the /activity window.
import type { CardGameUi } from '../game';
import { paidWho } from '../model';
import { TdcRules } from './TdcRules';
import { TdcTable } from './TdcTable';

export const TDC_GAME: CardGameUi<'tdc'> = {
  key: 'tdc',
  Table: p => (
    <TdcTable
      t={p.view}
      me={p.seat}
      host={p.host}
      who={p.who}
      paid={paidWho(p.c.paid, p.members, p.me, p.who)}
      late={p.late}
      seats={p.join()}
      act={p.act}
    />
  ),
  Rules: TdcRules,
  steps: {
    initial: () => null,
    step: (q, el, prev, next) =>
      q.fly(el, prev, next, {
        sameDeal: (a, b) => a.round === b.round && a.startedAt === b.startedAt,
        plays: t => [...t.lastTrick, ...t.trick],
      }),
  },
  round: 'la manche',
  next: 'donne',
  help: 'Aussi appelé Président. Se débarrasser de ses cartes le premier : les rôles de la manche donnent des points et des échanges de cartes.',
  players: { note: () => '' },
  settings: null,
  pick: 'Se débarrasser de ses cartes le premier · de 3 à 8 joueurs',
  command: { code: 'trou-du-cul', names: ['trou du cul', 'tdc', 'president'], rank: 0 },
};
