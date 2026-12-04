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
