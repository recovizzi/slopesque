## Why

La passe qualité ARCH-004 (audit, entrées A4-21, A4-26, A4-100) montre que la vie d'une manche est recopiée dans chacun
des quatre jeux de cartes du serveur (Trou du cul, Tarot, Texas Hold'em, Coinche) : la donne, la fin de manche et son
compte, les départs, les robots, l'horloge du tour. La table commune (`CardsTable`) ne porte que les places. Un
cinquième jeu recopierait encore une soixantaine de lignes d'ordonnancement subtil, et une correction se ferait quatre
fois. Les quatre copies ont d'ailleurs divergé : le Tarot n'entre pas dans l'activité Cartes à la donne, seul le Trou du
cul dit les places libérées, `cards:pass` est accepté sans rien faire au Tarot et à la Coinche, et quand la règle refuse
le coup d'un robot, chaque jeu a son propre secours (le Tarot, tout un second robot). L'utilisateur accepte le
2026-12-07 de faire cette refonte maintenant, avant la 0.2.0 (`DECISIONS.md` d'ARCH-004), pour un cœur des cartes
propre et prêt pour les jeux à venir.

## What Changes

- **Un seul déroulé de manche**, dans la table commune (`apps/server/src/activities/cards/rounds.ts`, `TableRounds`,
  partie de `CardsTable`) : « Distribuer », la donne suivante d'une partie de plusieurs donnes, le coup d'un joueur, le
  coup d'un robot, le pas qui suit chaque coup (horloge du tour, compte, robots, donne suivante). Un jeu n'écrit plus que
  ses règles, par les crochets du contrat `CardGame` (`table.ts`) : `start`, `nextDeal`, `play`, `refused`,
  `cardMove`, `decide`, `firstLegal`, `next`, `progress`, `count`, et son état (`state`, `inRound`, `turn`…).
- **Les écarts alignés** sur le comportement le plus complet, pour tous les jeux (spec `card-games`, « Déroulé commun
  d'une manche de cartes ») :
  - l'entrée dans l'activité Cartes à la donne, quel que soit le jeu (le Tarot ne la faisait pas) ;
  - la place d'un joueur parti pendant une donne prend un nom de robot au compte, et le chat le dit (« Léa a quitté la
    table : un robot prend sa place. ») : seul le Trou du cul le disait ; une donne où tout le monde a passé (Tarot,
    Coinche) est comptée aussi (sans points), et libère donc ces places ;
  - un coup refusé de la même façon partout : « Tu n'es pas à la table. », puis « Ce n'est pas ton tour. » (le Tarot
    laissait la règle répondre), puis le message de la règle ; `cards:pass` refusé avec un message là où l'on ne passe
    pas un pli (Tarot, Coinche : accepté sans rien faire ; Hold'em : déjà refusé) ;
  - l'horloge du tour (« Exclure ? » après 30 s) repart après chaque coup joué, comme au Trou du cul, même quand la
    même place rejoue aussitôt ;
  - un robot dont la règle refuse le coup joue le **premier coup permis** (`firstLegal` de chaque jeu dans
    `packages/engines`), dit dans le journal du serveur : le Trou du cul, le Hold'em et la Coinche le faisaient déjà
    (sans le journal pour les deux premiers), le Tarot jouait le coup de son robot le plus simple.
- [engines] `firstLegal` pour les quatre jeux ; `Tarot.call` refuse un appel hors de la phase d'appel au lieu de lever
  une erreur (le secours du robot est alors atteint) ; `TarotAI.simplest`, devenu sans usage, retiré (les robots les
  plus simples restent, joués par les tests des moteurs).
- [docs] `ARCHITECTURE.md` (« Le contrat d'un jeu de cartes », « Ajouter un jeu de cartes ») et `CLAUDE.md`.

Rien ne change sur le fil (instantané du protocole identique), ni en base, ni dans le rythme des robots (`pacing`), ni
dans les décisions des robots (instantané `robots-trace` identique, mêmes résultats des duels sur un hasard semé).

## Capabilities

### Modified Capabilities
- `card-games` : une exigence ajoutée, « Déroulé commun d'une manche de cartes ».
- `code-architecture` : une exigence ajoutée, « Le déroulé d'une manche dans la table commune ».

## Impact

- Code : `apps/server/src/activities/cards/` (`rounds.ts` nouveau, `table.ts`, `table.service.ts`, `timers.ts`,
  `cards.activity.ts`, `cards.module.ts`, les quatre services de jeu et leurs modules, `tarot/moves.ts`),
  `packages/engines` (`firstLegal`, `Tarot.call`, `tarot-ai.ts`).
- Tests : `apps/server/test/cards/` (`rounds.test.ts` : le déroulé, une fois pour les quatre jeux ;
  `round-hooks.test.ts` : les crochets propres à chaque jeu ; les tests existants appellent `CardsTable.deal`),
  `packages/engines/src/first-legal.test.ts`.
- Comportements visibles : ceux de la liste ci-dessus, tous dans des cas rares (un joueur parti pendant la donne, un
  coup hors de son tour, une intention que le panneau n'envoie pas, un robot dont le coup est refusé).
