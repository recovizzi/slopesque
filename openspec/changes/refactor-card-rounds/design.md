## Context

Avant ce changement, chaque jeu de cartes du serveur (`activities/cards/<jeu>/<jeu>.service.ts`) écrivait sa manche
entière autour de ses règles : refus pendant une manche, `seating.prepare`, crédit des places, `dealing`, `paid` et
`settled` remis à zéro, `setLive`, horloge du tour, `switcher.enter` (sauf au Tarot), puis à chaque pas `restart`, le
compte (points, Palmarès, `members.emit`, `Table.settle`), le robot suivant ou l'attente d'un joueur, la donne suivante.
Les constructeurs prenaient sept services du noyau. Les copies avaient divergé (voir « Écarts alignés »).

## Goals / Non-Goals

**Goals :** un seul déroulé, écrit une fois ; un jeu = ses règles, par des crochets nommés et documentés ; un cinquième
jeu sans rien recopier ; les écarts tranchés et écrits ; le même rythme des robots, le même protocole, les mêmes
décisions des robots.

**Non-Goals :** le côté web (un contrat et un registre par jeu, la file des vues : plus tard, A4-218) ; les intentions
sur le fil (renommées dans une vague du protocole à part) ; l'option « plis visibles » du Tarot (A4-34, au backlog).

## Decisions

### 1. Le déroulé dans `TableRounds`, partie de `CardsTable`

`rounds.ts` porte une classe `TableRounds` construite par `CardsTable` (comme `TableSeating`, ses places, et
`TableTimers`, ses minuteurs), qui reçoit de la table ce qu'elle en lit (`RoundsTable`) et les services du salon qui
écrivent (registre, membres, voix, classements, Palmarès, changement d'activité). `CardsTable` garde son API : `deal`,
`move`, `play`, `after` lui délèguent ; les jeux, `CardsActivity` et `TableLook` ne voient que la table.

Rejeté : un fournisseur Nest à part (`CardRounds`) injecté par les jeux. La table l'appellerait (son `after` pour les
places, ses minuteurs) et il lirait la table : un cycle d'injection, ou une inscription au démarrage — ce que la
règle « pas d'inscription dans un constructeur » évite.

### 2. Les crochets d'un jeu (`CardGame<M>`, `table.ts`)

`M` est le coup selon les règles du jeu. Le déroulé appelle :

| Crochet | Quand | Rend |
|---|---|---|
| `start(rt)` | une nouvelle manche, la table prête (places préparées, en attente assis, crédit) | ses lignes d'ouverture, dites une fois le salon dans l'activité |
| `nextDeal?(rt)` | entre deux donnes d'une partie de plusieurs (Hold'em, Coinche) | la donne à jouer une fois la table prête (`dealing`), ou `null` : la partie finit (Hold'em sans joueur) |
| `play(rt, seat, m)` | un coup, d'un joueur ou d'un robot | `null` si la règle le refuse, sinon sa suite : ses lignes, puis sa pause |
| `refused(rt, seat, m)` | un coup de joueur refusé | le message de la règle |
| `cardMove(rt, seat, move)` | `cards:play` / `cards:pass` | le coup du jeu, ou une `UserError` |
| `decide(rt, seat)` | le tour d'un robot | son coup, sur la vue de sa place (ce qu'il montre d'abord est dit : la poignée) |
| `firstLegal(rt, seat)` | la règle refuse le coup du robot | le premier coup permis (`packages/engines`) |
| `next(rt, pause)` | après chaque pas, lu aussitôt | la place attendue (et la pause d'un robot), la donne suivante ou une nouvelle manche (et après combien), ou rien |
| `progress?(rt)` | après chaque pas, avant le compte | ce que le chat dit de la partie (Hold'em : les éliminés d'une main) |
| `count(rt)` | après chaque pas, tant que rien n'est compté | le compte dû : chaque place, ses points et son entrée au Palmarès, puis les lignes |

Et l'état : `init`, `restore`, `clear`, `state` (l'objet de la manche, le même de sa donne à sa fin : il remplace
`dealt` et sert de garde aux minuteurs), `inRound`, `turn`, `view`, `out`. Les mots : `busy` (le refus de
« Distribuer ») s'ajoute à `round`, `nextRound`, `seatsRule` ; `countsEachDeal` (la Coinche) dit que chaque donne est
comptée et créditée de nouveau.

« Entre deux donnes » se lit sans crochet : une manche en cours (`inRound`) dont aucune place n'a la main
(`turn === null`) — vrai seulement au Hold'em (abattage) et à la Coinche (donne comptée).

`next` est lu avant tout `await` du pas (comme les jeux le faisaient : le Hold'em calcule là les animations montrées
depuis le pas précédent) ; le compte et les lignes viennent ensuite, puis le pas prévu.

Rejeté : un crochet par étape fine (`announce`, `pay`, `settleLines`…) : plus de surface pour le même résultat ; les
lignes sont rendues par `start`, `count` et la suite d'un coup, et dites par le déroulé au bon moment.

### 3. Le secours d'un robot : le premier coup permis

Le déroulé essaie le coup du robot ; refusé, il le dit dans le journal (`warn`) et joue `firstLegal`, défini par les
moteurs avec les règles (« le premier coup permis » : passer ou parler avant tout, sinon la première carte permise ;
le Tarot : passer, le premier Roi appelable, les premières cartes écartables, la première carte permise ; le Hold'em :
parole, sinon se coucher ; le Trou du cul : passer, sinon, à l'entame, sa plus petite carte). Refusé lui aussi (ce qui
serait un défaut des moteurs), le pas échoue et les minuteurs de la table le journalisent et regardent de nouveau.
Pour que la règle refuse au lieu de lever une erreur, `Tarot.call` vérifie la phase avant de lire la main du preneur.

Rejeté : garder le robot le plus simple du Tarot comme secours (une seconde stratégie de 70 lignes à maintenir pour un
cas qui ne devrait pas arriver) ; le secours dans chaque jeu (de nouveau quatre copies).

### 4. Écarts alignés (le comportement le plus complet, pour tous)

| Écart | Avant | Après |
|---|---|---|
| Entrer dans l'activité Cartes à la donne | Trou du cul, Hold'em, Coinche ; pas le Tarot | tous (sans effet visible aujourd'hui : « Distribuer » hors des Cartes distribue le premier jeu du catalogue) |
| Places des joueurs partis, au compte | libérées partout, dites au seul Trou du cul | dites partout |
| Donne où tout le monde a passé (Tarot, Coinche) | rien compté ; la place d'un joueur parti perdait son crédit à la donne suivante sans être libérée ni dite | comptée sans points : places libérées et dites ; au Tarot, le salon n'est plus noté « en jeu » pendant la pause avant la nouvelle donne (un redémarrage à ce moment ne dit plus de donne perdue) |
| `cards:pass` | Trou du cul : la règle ; Hold'em : refusé ; Tarot, Coinche : accepté sans rien faire | refusé avec un message au Tarot et à la Coinche |
| Coup hors de son tour | « Ce n'est pas ton tour. », sauf au Tarot (le message de la règle) | « Ce n'est pas ton tour. » partout |
| Horloge du tour après un coup | Trou du cul : repart toujours ; ailleurs, continue si la même place rejoue | repart toujours |
| Secours d'un robot refusé | quatre (voir 3) ; journalisé au Tarot et à la Coinche seulement | le premier coup permis, journalisé partout |
| Points nuls | écrits (Trou du cul, Tarot), pas écrits (Hold'em, Coinche) | pas écrits (le classement lit l'absence comme 0) |
| Ordre `credit` / `dealing` | crédit puis `dealing` ; la donne suivante de la Coinche, l'inverse | `dealing` puis crédit (identique : `prepare` a déjà assis les joueurs en attente) |
| Fin d'une partie de Coinche | `setLive(null)` et la ligne de fin après le compte de la donne | `setLive(null)` d'abord (comme les autres jeux) ; la ligne de fin suit celle de la donne, puis les places libérées |

## Risks / Trade-offs

- L'ordre des effets compte (points, Palmarès, lignes, `setLive`) : il est gardé pour chaque jeu, sauf les lignes
  ajoutées et la fin de la Coinche (tableau ci-dessus). Les tests du serveur (`test/cards/`, intégration), l'e2e
  `cards`, `holdem`, `coinche` et l'instantané `robots-trace` le vérifient.
- Le rythme des robots : les mêmes formules (`@slopesque/shared/pacing`), lues par les mêmes crochets.
