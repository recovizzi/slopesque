## ADDED Requirements

### Requirement: Le déroulé d'une manche dans la table commune
Le déroulé d'une manche de cartes SHALL être écrit une seule fois, dans la table commune
(`apps/server/src/activities/cards/rounds.ts`, `TableRounds`, partie de `CardsTable`) : « Distribuer », la donne
suivante d'une partie de plusieurs donnes, le coup d'un joueur, le coup d'un robot et son secours (le premier coup
permis), le pas qui suit chaque coup (horloge du tour, progrès, compte, robots, donne suivante), l'annulation, les
minuteurs de la table. Un jeu de cartes MUST n'y apporter que ses règles, par les crochets du contrat `CardGame<M>`
(`activities/cards/table.ts`, `M` : son coup) : son état (`init`, `restore`, `clear`, `state`, `inRound`, `turn`,
`view`, `out`), ses mots (`busy` et les autres), et à chaque étape `start`, `nextDeal`, `play`, `refused`, `cardMove`,
`decide`, `firstLegal`, `next`, `progress`, `count`. Un service de jeu MUST ne pas réécrire une étape du déroulé
(préparer la table, créditer les places, `setLive`, entrer dans l'activité, payer les points, écrire le Palmarès,
libérer les places, programmer un robot) : il MUST ne dépendre que de la table (et de la voix du salon pour ses
propres lignes). Le premier coup permis de chaque jeu MUST être une règle des moteurs (`firstLegal`), testée ; une
règle des moteurs MUST refuser (rendre `false`) un coup impossible, jamais lever d'erreur.

#### Scenario: Ajouter un jeu de cartes, côté serveur
- **WHEN** un développeur ajoute un cinquième jeu de cartes
- **THEN** son service (`@TableGame()`, `implements CardGame<Coup>`) n'écrit que son état, ses mots et ses crochets ;
  il ne touche ni `rounds.ts`, ni `table.service.ts`, ni `CardsActivity`, et le déroulé (Distribuer, robots, compte,
  places libérées) est le même que pour les quatre autres

#### Scenario: Corriger le déroulé
- **WHEN** une correction touche la donne, le compte, les robots ou l'horloge du tour
- **THEN** elle se fait une fois, dans `rounds.ts`, et vaut pour tous les jeux ; `test/cards/rounds.test.ts` la vérifie
  pour chacun
