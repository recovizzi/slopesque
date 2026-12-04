## 1. Spec

- [x] 1.1 [spec] `card-games` : « Ordre du jeu autour de la table » (prendre une place, l'ordre des places, qui donne,
  parle et entame, le sens du jeu, les pastilles dans l'ordre du jeu depuis ma place)

## 2. Ordre du jeu

- [x] 2.1 [engines] Tests de l'ordre du jeu des quatre jeux : places dans divers ordres, robots, sorties et
  éliminations, donnes qui tournent (premier à parler, donneur, bouton et blindes, tête-à-tête)
- [x] 2.2 [server] Table d'un salon chargé préparée (on peut s'asseoir avant la première donne) ; tests : prendre,
  quitter, reprendre sa place entre deux donnes, le premier à parler qui avance quelle que soit la place des joueurs
- [x] 2.3 [web] `seatsAround` : les pastilles des autres places dans l'ordre du jeu depuis la mienne (Trou du cul,
  Tarot, Hold'em, Coinche), l'ordre de la table pour un spectateur ; tests

## 3. Tests sans chronomètre

- [x] 3.1 [engines] Robots « fort » du Hold'em et du Tarot : travail d'une décision compté (mains évaluées, coups
  simulés) et borné, sur un hasard semé, au lieu d'un temps mesuré
- [x] 3.2 [engines] Parties entières des robots (Trou du cul, Tarot, Hold'em, Coinche) sur un hasard semé : les mêmes
  donnes et décisions à chaque fois

## 4. Vérification

- [x] 4.1 `pnpm check`, `pnpm build`, suites e2e `cards`, `holdem`, `coinche`

## 5. Décisions de l'utilisateur (sens du jeu, priorité des places, changement de jeu)

- [x] 5.1 [spec] `card-games` : « Prendre une place » (la sienne en pleine manche, puis une place jamais tenue, puis la
  plus anciennement libérée ; la mémoire remise à zéro quand la table est mise ; un autre jeu libère toutes les
  places ; une table réduite ; plus « joueur » sans place) ; « Ordre du jeu autour de la table » (le sens de chaque
  jeu, les pastilles dans ce sens, le spectateur) ; la Coinche de `define-game-concept` (« à sa droite »)
- [x] 5.2 [engines] `Table.join` : la priorité des places ; `freed` (heure de libération) posé par `leave`, remis à
  zéro par `seatTable` ; tests en tableau
- [x] 5.3 [shared, web] `CardGameEntry.direction` (`left` / `right`) ; `seatsAround` dans le sens du jeu (Tarot et
  Coinche vers la droite), le spectateur aussi ; « Prendre la place de … » nomme la place que la règle donne ; règles
  affichées (Tarot, Coinche, Trou du cul) ; tests
- [x] 5.4 [server] Un autre jeu : toutes les places libérées, plus « joueurs », une ligne du chat ; table réduite :
  ceux qui n'ont plus de place, plus « joueurs », dits ; tests en tableau
- [x] 5.5 [e2e] `cards`, `coinche`, `holdem` : le côté des pastilles depuis une autre place que la 1 ; les places
  reprises après un changement de jeu
- [x] 5.6 `pnpm check`, `pnpm build`, suites e2e `cards`, `holdem`, `coinche` ; captures Tarot et Coinche depuis une
  autre place que la 1

## 6. Décisions de l'utilisateur (sa place à chaque retour, aucun joueur exclu, tout changement d'activité)

- [x] 6.1 [spec] `card-games` « Prendre une place » (sa place à chaque retour, pas moins de places que de joueurs, tout
  changement d'activité libère les places) ; `game-session` (reprendre part après un changement d'activité ; jamais un
  joueur exclu par un réglage)
- [x] 6.2 [engines] `CardSeat.held` (le dernier joueur assis), `seatFor` : la sienne d'abord à chaque retour ;
  `seatsNeeded` (le plus petit nombre permis qui assoit les joueurs) ; tests en tableau
- [x] 6.3 [server] Tout changement d'activité : places libérées (sauf une donne lancée depuis une autre activité),
  plus personne « joueur » (`RoomMembers.clearPlaying`) ; nombre de places refusé sous le nombre de joueurs assis,
  gardé à la donne si des joueurs se sont assis entre-temps ; « Plus de place pour … » retiré ; tests en tableau
- [x] 6.4 [web] « Joueurs » de Partie et nombres de la fenêtre des activités grisés sous le nombre de joueurs assis,
  avec la raison ; tests
- [x] 6.5 [e2e] `cards` : Cartes → Chat → même jeu, places libres ; sa place reprise après la donne ; `decks` : la
  place reprise attendue après le changement de jeu (course du test)
- [x] 6.6 `pnpm check`, `pnpm build`, suites e2e `run`, `cards`, `holdem`, `coinche`, `decks`

## 7. Décisions de l'utilisateur (attendre une place, moins de places : les robots neutres d'abord)

- [ ] 7.1 [spec] `card-games` « Prendre une place » : attendre une place (sauf Hold'em), la table qui s'agrandit à la
  donne suivante ; moins de places : les joueurs gardent leur place, les robots neutres retirés d'abord, puis ceux qui
  remplaçaient un joueur parti ; la mémoire des places gardées ; `proposal.md` (quatrième tour)
- [ ] 7.2 [engines] `Table.resize` (places retirées et ajoutées, mémoire gardée, renumérotées) ; l'ordre du jeu d'une
  table réduite ; tests en tableau
- [ ] 7.3 [shared, server] `waiting` (la file, dans la vue ; `table:join` → `waiting`) ; assis à la donne suivante
  (`CardsTable.seatWaiting` : `prepare`, `dealing`), tout de suite hors d'une donne ; la table qui s'agrandit (dit) ;
  « Ne plus attendre » (`table:leave`), absent du salon, changement d'activité ; Hold'em sans file
  (`CardGame.noWaiting`) ; `prepare` : `resize` au lieu d'une table remise ; tests en tableau
- [ ] 7.4 [web] « Tu attends une place… », « Ne plus attendre » ; « Attendre une place » ; tests
- [ ] 7.5 [e2e] `cards` : trois joueurs de plus (sockets) ; attendre la manche suivante, ne plus attendre, assis à la
  distribution ; la table qui s'agrandit avant la première donne
- [ ] 7.6 `pnpm check`, `pnpm build`, suites e2e `cards`, `decks`, `coinche`, `holdem`, `run`
